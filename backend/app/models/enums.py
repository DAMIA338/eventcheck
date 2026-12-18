from enum import StrEnum


class UserRole(StrEnum):
    """Supported user roles for RBAC."""

    PARTICIPANT = "PARTICIPANT"
    ORGANIZER = "ORGANIZER"
    ADMIN = "ADMIN"


class EventStatus(StrEnum):
    """Lifecycle states of an event."""

    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"


class TicketStatus(StrEnum):
    """Lifecycle states of a ticket."""

    VALID = "VALID"
    CHECKED_IN = "CHECKED_IN"
    CANCELLED = "CANCELLED"

class TicketCategoryName(StrEnum):
    """Supported ticket categories."""

    STANDARD = "STANDARD"
    STUDENT = "STUDENT"
    STAFF = "STAFF"