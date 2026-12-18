from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import EventStatus, TicketCategoryName, TicketStatus


class TicketCategorySummary(BaseModel):
    """Compact ticket category info embedded in ticket responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: TicketCategoryName
    price: float


class TicketEventSummary(BaseModel):
    """Compact event info embedded in ticket responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    location: str
    city: str
    event_date: datetime
    price: float
    status: EventStatus


class TicketHolderSummary(BaseModel):
    """Compact participant info returned during check-in."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str


class TicketBookRequest(BaseModel):
    """Optional input payload for booking a ticket in a specific category."""

    category_id: int | None = None


class TicketResponse(BaseModel):
    """Ticket output representation with optional nested event and category."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    category_id: int | None = None
    qr_code_token: str
    status: TicketStatus
    purchased_at: datetime
    checked_in_at: datetime | None = None
    event: TicketEventSummary | None = None
    category: TicketCategorySummary | None = None


class CheckInRequest(BaseModel):
    """Input payload for scanning a ticket QR code token."""

    qr_code_token: str = Field(..., min_length=1, max_length=64)

    @field_validator("qr_code_token")
    @classmethod
    def strip_token(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Le code QR est requis.")
        return cleaned


class CheckInResponse(BaseModel):
    """Response returned upon successful ticket check-in."""

    message: str
    ticket: TicketResponse
    holder: TicketHolderSummary