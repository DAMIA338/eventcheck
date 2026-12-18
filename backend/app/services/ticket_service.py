import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.enums import EventStatus, TicketStatus, UserRole
from app.models.event import Event
from app.models.ticket import Ticket
from app.models.ticket_category import TicketCategory
from app.models.user import User

MAX_TICKETS_PER_USER_PER_EVENT = 1


def book_ticket(
    db: Session,
    event_id: int,
    user: User,
    category_id: int | None = None,
) -> Ticket:
    """Book one ticket atomically, decrementing category and event quotas to prevent overbooking."""
    event = db.query(Event).filter(Event.id == event_id).with_for_update().first()
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Événement introuvable.",
        )

    if event.status != EventStatus.PUBLISHED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Les réservations ne sont possibles que pour les événements publiés.",
        )

    if event.available_seats <= 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Complet : aucune place disponible pour cet événement.",
        )

    active_user_tickets = (
        db.query(Ticket)
        .filter(
            Ticket.user_id == user.id,
            Ticket.event_id == event.id,
            Ticket.status != TicketStatus.CANCELLED,
        )
        .count()
    )
    if active_user_tickets >= MAX_TICKETS_PER_USER_PER_EVENT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vous avez déjà réservé un billet pour cet événement.",
        )

    has_categories = (
        db.query(TicketCategory.id).filter(TicketCategory.event_id == event.id).first() is not None
    )
    selected_category: TicketCategory | None = None

    if has_categories:
        if category_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Veuillez sélectionner une catégorie de billet.",
            )
        selected_category = (
            db.query(TicketCategory)
            .filter(
                TicketCategory.id == category_id,
                TicketCategory.event_id == event.id,
            )
            .with_for_update()
            .first()
        )
        if selected_category is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Catégorie de billet introuvable pour cet événement.",
            )
        if selected_category.available_seats <= 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Complet : aucune place disponible pour la catégorie {selected_category.name.value}.",
            )
        selected_category.available_seats -= 1
    elif category_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cet événement ne possède pas de catégories de billets.",
        )

    event.available_seats -= 1
    ticket = Ticket(
        user_id=user.id,
        event_id=event.id,
        category_id=selected_category.id if selected_category else None,
        qr_code_token=str(uuid.uuid4()),
        status=TicketStatus.VALID,
    )
    db.add(ticket)
    db.commit()

    return (
        db.query(Ticket)
        .options(joinedload(Ticket.event), joinedload(Ticket.category))
        .filter(Ticket.id == ticket.id)
        .one()
    )


def get_user_tickets(db: Session, user_id: int) -> list[Ticket]:
    """Return all tickets belonging to a user with eager-loaded event and category metadata."""
    return (
        db.query(Ticket)
        .options(joinedload(Ticket.event), joinedload(Ticket.category))
        .filter(Ticket.user_id == user_id)
        .order_by(Ticket.purchased_at.desc())
        .all()
    )


def check_in_ticket(db: Session, qr_code_token: str, actor: User) -> tuple[Ticket, User]:
    """Validate and check in a ticket by QR code token with anti-fraud status checks."""
    ticket = (
        db.query(Ticket)
        .filter(Ticket.qr_code_token == qr_code_token.strip())
        .with_for_update()
        .first()
    )
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Billet introuvable : code QR inconnu.",
        )

    event = db.get(Event, ticket.event_id)
    holder = db.get(User, ticket.user_id)
    if event is None or holder is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Données associées au billet introuvables.",
        )

    if actor.role != UserRole.ADMIN and event.organizer_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous n'êtes pas autorisé à valider les billets de cet événement.",
        )

    if ticket.status == TicketStatus.CHECKED_IN:
        if ticket.checked_in_at:
            local_time = ticket.checked_in_at.astimezone().strftime("%d/%m/%Y à %H:%M")
            message = f"Ce billet a déjà été scanné le {local_time}."
        else:
            message = "Ce billet a déjà été scanné précédemment."
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=message,
        )

    if ticket.status == TicketStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ce billet a été annulé et ne peut pas être utilisé.",
        )

    if event.status == EventStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="L'événement associé à ce billet a été annulé.",
        )

    ticket.status = TicketStatus.CHECKED_IN
    ticket.checked_in_at = datetime.now(UTC)
    db.commit()

    loaded_ticket = (
        db.query(Ticket)
        .options(joinedload(Ticket.event), joinedload(Ticket.category))
        .filter(Ticket.id == ticket.id)
        .one()
    )
    return loaded_ticket, holder


def cancel_ticket(db: Session, ticket_id: int, actor: User) -> Ticket:
    """Cancel a valid ticket and restore one available seat to its event and category."""
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).with_for_update().first()
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Billet introuvable.",
        )

    if actor.role != UserRole.ADMIN and ticket.user_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous n'êtes pas autorisé à annuler ce billet.",
        )

    if ticket.status == TicketStatus.CHECKED_IN:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Impossible d'annuler un billet déjà scanné.",
        )

    if ticket.status == TicketStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ce billet est déjà annulé.",
        )

    if ticket.category_id is not None:
        category = (
            db.query(TicketCategory)
            .filter(TicketCategory.id == ticket.category_id)
            .with_for_update()
            .first()
        )
        if category is not None and category.available_seats < category.quota:
            category.available_seats += 1

    event = db.query(Event).filter(Event.id == ticket.event_id).with_for_update().first()
    if event is not None and event.available_seats < event.capacity:
        event.available_seats += 1

    ticket.status = TicketStatus.CANCELLED
    db.commit()

    return (
        db.query(Ticket)
        .options(joinedload(Ticket.event), joinedload(Ticket.category))
        .filter(Ticket.id == ticket.id)
        .one()
    )