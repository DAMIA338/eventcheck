from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    Enum,
    Float,
    ForeignKey,
    Integer,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import TicketCategoryName

if TYPE_CHECKING:
    from app.models.event import Event
    from app.models.ticket import Ticket


class TicketCategory(Base):
    """Ticket tier with its own price and quota for an event."""

    __tablename__ = "ticket_categories"
    __table_args__ = (
        CheckConstraint("quota > 0", name="ck_ticket_categories_quota_positive"),
        CheckConstraint("available_seats >= 0", name="ck_ticket_categories_available_non_negative"),
        CheckConstraint("available_seats <= quota", name="ck_ticket_categories_available_lte_quota"),
        CheckConstraint("price >= 0", name="ck_ticket_categories_price_non_negative"),
        UniqueConstraint("event_id", "name", name="uq_event_category_name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("events.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[TicketCategoryName] = mapped_column(
        Enum(TicketCategoryName, name="ticket_category_name", native_enum=False),
        nullable=False,
    )
    price: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    quota: Mapped[int] = mapped_column(Integer, nullable=False)
    available_seats: Mapped[int] = mapped_column(Integer, nullable=False)

    event: Mapped["Event"] = relationship("Event", back_populates="categories")
    tickets: Mapped[list["Ticket"]] = relationship("Ticket", back_populates="category")