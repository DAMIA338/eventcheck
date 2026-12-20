"""Script de peuplement initial (seed) pour la base de données EventCheck.

Insère :
- 1 Administrateur
- 1 Organisateur
- 2 Participants
- 4 Événements (différents statuts et villes)
- Quelques billets de démonstration (VALID, CHECKED_IN, CANCELLED)
"""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models import Event, EventStatus, Ticket, TicketStatus, User, UserRole


def seed_database(db: Session) -> None:
    """Populate initial demo data idempotently."""
    if db.query(User).first() is not None:
        print("La base contient déjà des utilisateurs : seed ignoré.")
        return

    admin = User(
        email="admin@eventcheck.local",
        password_hash=hash_password("Admin1234!"),
        full_name="Clara Admin",
        role=UserRole.ADMIN,
    )
    organizer = User(
        email="organizer@eventcheck.local",
        password_hash=hash_password("Organizer1234!"),
        full_name="Lucas Organisateur",
        role=UserRole.ORGANIZER,
    )
    alice = User(
        email="alice@eventcheck.local",
        password_hash=hash_password("Participant1234!"),
        full_name="Alice Martin",
        role=UserRole.PARTICIPANT,
    )
    bob = User(
        email="bob@eventcheck.local",
        password_hash=hash_password("Participant1234!"),
        full_name="Bob Dupont",
        role=UserRole.PARTICIPANT,
    )
    db.add_all([admin, organizer, alice, bob])
    db.flush()

    now = datetime.now(UTC)

    event_1 = Event(
        organizer_id=organizer.id,
        title="Summit Architecture Cloud & IA",
        description=(
            "Une journée de conférences techniques sur les architectures distribuées, "
            "FastAPI, Kubernetes et l'IA appliquée en production."
        ),
        location="Palais des Congrès - Porte Maillot",
        city="Paris",
        event_date=now + timedelta(days=14),
        capacity=120,
        available_seats=118,
        price=49.0,
        status=EventStatus.PUBLISHED,
    )
    event_2 = Event(
        organizer_id=organizer.id,
        title="Atelier React & Tailwind Design System",
        description=(
            "Workshop pratique pour construire un design system accessible et rapide "
            "avec React 18, Vite et Tailwind CSS."
        ),
        location="H7 - La Confluence",
        city="Lyon",
        event_date=now + timedelta(days=21),
        capacity=40,
        available_seats=39,
        price=25.0,
        status=EventStatus.PUBLISHED,
    )
    event_3 = Event(
        organizer_id=organizer.id,
        title="Meetup Cybersécurité & Zero Trust",
        description="Retours d'expérience sur JWT, RBAC et sécurisation d'API REST.",
        location="EuraTechnologies",
        city="Lille",
        event_date=now + timedelta(days=30),
        capacity=60,
        available_seats=60,
        price=0.0,
        status=EventStatus.DRAFT,
    )
    event_4 = Event(
        organizer_id=organizer.id,
        title="Forum DevOps Méditerranée",
        description="Conférence annuelle CI/CD, observabilité et automatisation.",
        location="Palais du Pharo",
        city="Marseille",
        event_date=now - timedelta(days=10),
        capacity=100,
        available_seats=99,
        price=35.0,
        status=EventStatus.COMPLETED,
    )
    db.add_all([event_1, event_2, event_3, event_4])
    db.flush()

    tickets = [
        Ticket(
            user_id=alice.id,
            event_id=event_1.id,
            qr_code_token=str(uuid.uuid4()),
            status=TicketStatus.VALID,
        ),
        Ticket(
            user_id=bob.id,
            event_id=event_1.id,
            qr_code_token=str(uuid.uuid4()),
            status=TicketStatus.VALID,
        ),
        Ticket(
            user_id=alice.id,
            event_id=event_2.id,
            qr_code_token=str(uuid.uuid4()),
            status=TicketStatus.VALID,
        ),
        Ticket(
            user_id=bob.id,
            event_id=event_2.id,
            qr_code_token=str(uuid.uuid4()),
            status=TicketStatus.CANCELLED,
        ),
        Ticket(
            user_id=alice.id,
            event_id=event_4.id,
            qr_code_token=str(uuid.uuid4()),
            status=TicketStatus.CHECKED_IN,
            checked_in_at=now - timedelta(days=10),
        ),
    ]
    db.add_all(tickets)
    db.commit()
    print("Seed EventCheck terminé : 4 utilisateurs, 4 événements, 5 billets insérés.")


def main() -> None:
    """Create tables if needed and run the seed routine."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


if __name__ == "__main__":
    main()
