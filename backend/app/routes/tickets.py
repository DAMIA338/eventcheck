from fastapi import APIRouter, Body, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.ticket import (
    CheckInRequest,
    CheckInResponse,
    TicketBookRequest,
    TicketHolderSummary,
    TicketResponse,
)
from app.services import ticket_service

router = APIRouter(prefix="/tickets", tags=["Tickets"])


@router.post(
    "/book/{event_id}",
    response_model=TicketResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Réserver un billet pour un événement (Participant)",
)
def book_ticket(
    event_id: int,
    payload: TicketBookRequest | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.PARTICIPANT])),
) -> TicketResponse:
    """Book one ticket for a published event with transactional seat locking."""
    category_id = payload.category_id if payload else None
    ticket = ticket_service.book_ticket(db, event_id, current_user, category_id=category_id)
    return TicketResponse.model_validate(ticket)


@router.get(
    "/my-tickets",
    response_model=list[TicketResponse],
    summary="Consulter mes billets réservés (Participant)",
)
def get_my_tickets(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.PARTICIPANT])),
) -> list[TicketResponse]:
    """Return all tickets owned by the authenticated participant."""
    tickets = ticket_service.get_user_tickets(db, current_user.id)
    return [TicketResponse.model_validate(ticket) for ticket in tickets]


@router.post(
    "/check-in",
    response_model=CheckInResponse,
    summary="Scanner un billet QR Code pour le check-in (Organisateur / Admin)",
)
def check_in_ticket(
    payload: CheckInRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ORGANIZER, UserRole.ADMIN])),
) -> CheckInResponse:
    """Validate a ticket QR code token and mark it as CHECKED_IN."""
    ticket, holder = ticket_service.check_in_ticket(db, payload.qr_code_token, current_user)
    return CheckInResponse(
        message="Check-in validé avec succès.",
        ticket=TicketResponse.model_validate(ticket),
        holder=TicketHolderSummary.model_validate(holder),
    )


@router.patch(
    "/{ticket_id}/cancel",
    response_model=TicketResponse,
    summary="Annuler un billet valide",
)
def cancel_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.PARTICIPANT, UserRole.ADMIN])),
) -> TicketResponse:
    """Cancel an active ticket and free its seat on the event."""
    ticket = ticket_service.cancel_ticket(db, ticket_id, current_user)
    return TicketResponse.model_validate(ticket)