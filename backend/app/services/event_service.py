from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models.enums import EventStatus, UserRole
from app.models.event import Event
from app.models.ticket_category import TicketCategory
from app.models.user import User
from app.schemas.event import EventCreate

ALLOWED_EVENT_TRANSITIONS: dict[EventStatus, set[EventStatus]] = {
    EventStatus.DRAFT: {EventStatus.PUBLISHED, EventStatus.CANCELLED},
    EventStatus.PUBLISHED: {EventStatus.COMPLETED, EventStatus.CANCELLED},
    EventStatus.COMPLETED: set(),
    EventStatus.CANCELLED: set(),
}


def list_events(
    db: Session,
    city: str | None = None,
    search: str | None = None,
    event_status: EventStatus | None = None,
    organizer_id: int | None = None,
) -> list[Event]:
    """List events with eager-loaded organizer, categories and optional filters."""
    query = db.query(Event).options(
        joinedload(Event.organizer),
        selectinload(Event.categories),
    )

    if city:
        query = query.filter(Event.city.ilike(f"%{city.strip()}%"))

    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Event.title.ilike(pattern),
                Event.description.ilike(pattern),
                Event.location.ilike(pattern),
            )
        )

    if event_status is not None:
        query = query.filter(Event.status == event_status)

    if organizer_id is not None:
        query = query.filter(Event.organizer_id == organizer_id)

    return query.order_by(Event.event_date.asc()).all()


def get_event(db: Session, event_id: int) -> Event:
    """Retrieve a single event by ID with its organizer and categories eager-loaded."""
    event = (
        db.query(Event)
        .options(
            joinedload(Event.organizer),
            selectinload(Event.categories),
        )
        .filter(Event.id == event_id)
        .first()
    )
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Événement introuvable.",
        )
    return event


def create_event(db: Session, payload: EventCreate, organizer: User) -> Event:
    """Create a new event in DRAFT status owned by the given organizer."""
    capacity = payload.capacity
    price = payload.price

    if payload.categories:
        total_quota = sum(cat.quota for cat in payload.categories)
        if total_quota != payload.capacity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"La somme des quotas des catégories ({total_quota}) "
                    f"doit être égale à la capacité totale de l'événement ({payload.capacity})."
                ),
            )
        price = min(cat.price for cat in payload.categories)

    event = Event(
        organizer_id=organizer.id,
        title=payload.title,
        description=payload.description,
        location=payload.location,
        city=payload.city,
        event_date=payload.event_date,
        capacity=capacity,
        available_seats=capacity,
        price=price,
        status=EventStatus.DRAFT,
    )
    db.add(event)
    db.flush()

    for cat in payload.categories:
        db.add(
            TicketCategory(
                event_id=event.id,
                name=cat.name,
                price=cat.price,
                quota=cat.quota,
                available_seats=cat.quota,
            )
        )

    db.commit()
    return get_event(db, event.id)


def transition_event_status(
    db: Session,
    event_id: int,
    new_status: EventStatus,
    actor: User,
) -> Event:
    """Transition an event status while enforcing ownership and the strict state machine."""
    event = get_event(db, event_id)

    if actor.role != UserRole.ADMIN and event.organizer_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous n'êtes pas autorisé à modifier cet événement.",
        )

    allowed_targets = ALLOWED_EVENT_TRANSITIONS.get(event.status, set())
    if new_status not in allowed_targets:
        allowed_labels = (
            ", ".join(sorted(s.value for s in allowed_targets)) or "aucune (état terminal)"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Transition invalide de {event.status.value} vers {new_status.value}. "
                f"Transitions autorisées : {allowed_labels}."
            ),
        )

    event.status = new_status
    db.commit()
    return get_event(db, event.id)