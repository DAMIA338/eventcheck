from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import EventStatus, TicketCategoryName


class TicketCategoryCreate(BaseModel):
    """Input payload for defining a ticket category when creating an event."""

    name: TicketCategoryName
    price: float = Field(default=0.0, ge=0.0)
    quota: int = Field(..., gt=0, le=1000000)


class TicketCategoryResponse(BaseModel):
    """Ticket category output representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    name: TicketCategoryName
    price: float
    quota: int
    available_seats: int


class OrganizerSummary(BaseModel):
    """Compact organizer info embedded in event responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str


class EventCreate(BaseModel):
    """Input payload for creating a new event (starts in DRAFT status)."""

    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(default="", max_length=5000)
    location: str = Field(..., min_length=2, max_length=255)
    city: str = Field(..., min_length=2, max_length=120)
    event_date: datetime
    capacity: int = Field(..., gt=0, le=1000000)
    price: float = Field(default=0.0, ge=0.0)
    categories: list[TicketCategoryCreate] = Field(default_factory=list)

    @field_validator("title", "location", "city")
    @classmethod
    def strip_non_empty_fields(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Ce champ ne peut pas être vide.")
        return cleaned

    @field_validator("categories")
    @classmethod
    def validate_unique_categories(
        cls, categories: list[TicketCategoryCreate]
    ) -> list[TicketCategoryCreate]:
        names = [c.name for c in categories]
        if len(names) != len(set(names)):
            raise ValueError("Chaque catégorie (STANDARD, STUDENT, STAFF) ne peut apparaître qu'une seule fois.")
        return categories


class EventStatusUpdate(BaseModel):
    """Input payload for transitioning an event status."""

    status: EventStatus


class EventResponse(BaseModel):
    """Event output representation including organizer and ticket categories."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    organizer_id: int
    title: str
    description: str
    location: str
    city: str
    event_date: datetime
    capacity: int
    available_seats: int
    price: float
    status: EventStatus
    created_at: datetime
    organizer: OrganizerSummary | None = None
    categories: list[TicketCategoryResponse] = Field(default_factory=list)