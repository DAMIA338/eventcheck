from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models import User, UserRole

SQLALCHEMY_TEST_URL = "sqlite://"
test_engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(autouse=True)
def reset_database():
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def db_session():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def _register_and_login(
    client: TestClient,
    email: str,
    full_name: str,
    role: str = "PARTICIPANT",
    password: str = "Secret1234!",
) -> tuple[str, dict]:
    res = client.post(
        "/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": full_name,
            "role": role,
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return data["access_token"], data["user"]


def test_health_endpoint(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_auth_register_login_me_and_admin_forbidden(client: TestClient):
    bad_reg = client.post(
        "/auth/register",
        json={
            "email": "hacker@eventcheck.local",
            "password": "Password123!",
            "full_name": "Bad Actor",
            "role": "ADMIN",
        },
    )
    assert bad_reg.status_code == 422

    token, user = _register_and_login(client, "alice@test.fr", "Alice Test", "PARTICIPANT")
    assert user["role"] == "PARTICIPANT"

    me_res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "alice@test.fr"

    login_res = client.post(
        "/auth/login",
        json={"email": "alice@test.fr", "password": "Secret1234!"},
    )
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()


def test_event_state_machine_and_rbac(client: TestClient):
    participant_token, _ = _register_and_login(client, "p1@test.fr", "Part One", "PARTICIPANT")
    org_token, _ = _register_and_login(client, "org1@test.fr", "Org One", "ORGANIZER")

    future_date = (datetime.now(UTC) + timedelta(days=10)).isoformat()
    payload = {
        "title": "Conférence Python",
        "description": "FastAPI avancé",
        "location": "Station F",
        "city": "Paris",
        "event_date": future_date,
        "capacity": 2,
        "price": 15.0,
    }

    forbidden = client.post(
        "/events/",
        json=payload,
        headers={"Authorization": f"Bearer {participant_token}"},
    )
    assert forbidden.status_code == 403

    created = client.post(
        "/events/",
        json=payload,
        headers={"Authorization": f"Bearer {org_token}"},
    )
    assert created.status_code == 201
    event_id = created.json()["id"]
    assert created.json()["status"] == "DRAFT"
    assert created.json()["available_seats"] == 2

    bad_transition = client.patch(
        f"/events/{event_id}/status",
        json={"status": "COMPLETED"},
        headers={"Authorization": f"Bearer {org_token}"},
    )
    assert bad_transition.status_code == 400

    pub = client.patch(
        f"/events/{event_id}/status",
        json={"status": "PUBLISHED"},
        headers={"Authorization": f"Bearer {org_token}"},
    )
    assert pub.status_code == 200
    assert pub.json()["status"] == "PUBLISHED"

    backward = client.patch(
        f"/events/{event_id}/status",
        json={"status": "DRAFT"},
        headers={"Authorization": f"Bearer {org_token}"},
    )
    assert backward.status_code == 400


def test_booking_limits_and_checkin_antifraud(client: TestClient, db_session):
    org_token, _ = _register_and_login(client, "org@test.fr", "Org User", "ORGANIZER")
    p1_token, _ = _register_and_login(client, "p1@test.fr", "Participant One", "PARTICIPANT")
    p2_token, _ = _register_and_login(client, "p2@test.fr", "Participant Two", "PARTICIPANT")

    admin = User(
        email="admin@test.fr",
        password_hash=hash_password("Admin1234!"),
        full_name="Admin User",
        role=UserRole.ADMIN,
    )
    db_session.add(admin)
    db_session.commit()

    future_date = (datetime.now(UTC) + timedelta(days=5)).isoformat()
    created = client.post(
        "/events/",
        json={
            "title": "Hackathon Paris",
            "description": "48h de code",
            "location": "42 Paris",
            "city": "Paris",
            "event_date": future_date,
            "capacity": 3,
            "price": 0.0,
        },
        headers={"Authorization": f"Bearer {org_token}"},
    )
    event_id = created.json()["id"]

    draft_book = client.post(
        f"/tickets/book/{event_id}",
        headers={"Authorization": f"Bearer {p1_token}"},
    )
    assert draft_book.status_code == 400

    client.patch(
        f"/events/{event_id}/status",
        json={"status": "PUBLISHED"},
        headers={"Authorization": f"Bearer {org_token}"},
    )

    t1 = client.post(f"/tickets/book/{event_id}", headers={"Authorization": f"Bearer {p1_token}"})
    assert t1.status_code == 201
    t2 = client.post(f"/tickets/book/{event_id}", headers={"Authorization": f"Bearer {p1_token}"})
    assert t2.status_code == 201

    t3 = client.post(f"/tickets/book/{event_id}", headers={"Authorization": f"Bearer {p1_token}"})
    assert t3.status_code == 400

    t4 = client.post(f"/tickets/book/{event_id}", headers={"Authorization": f"Bearer {p2_token}"})
    assert t4.status_code == 201

    p3_token, _ = _register_and_login(client, "p3@test.fr", "Participant Three", "PARTICIPANT")
    sold_out = client.post(
        f"/tickets/book/{event_id}",
        headers={"Authorization": f"Bearer {p3_token}"},
    )
    assert sold_out.status_code == 409

    qr1 = t1.json()["qr_code_token"]
    qr2 = t2.json()["qr_code_token"]

    checkin_ok = client.post(
        "/tickets/check-in",
        json={"qr_code_token": qr1},
        headers={"Authorization": f"Bearer {org_token}"},
    )
    assert checkin_ok.status_code == 200
    assert checkin_ok.json()["ticket"]["status"] == "CHECKED_IN"
    assert checkin_ok.json()["ticket"]["checked_in_at"] is not None

    checkin_dup = client.post(
        "/tickets/check-in",
        json={"qr_code_token": qr1},
        headers={"Authorization": f"Bearer {org_token}"},
    )
    assert checkin_dup.status_code == 409

    t2_id = t2.json()["id"]
    cancel_res = client.patch(
        f"/tickets/{t2_id}/cancel",
        headers={"Authorization": f"Bearer {p1_token}"},
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"

    ev_after = client.get(f"/events/{event_id}").json()
    assert ev_after["available_seats"] == 1

    checkin_cancelled = client.post(
        "/tickets/check-in",
        json={"qr_code_token": qr2},
        headers={"Authorization": f"Bearer {org_token}"},
    )
    assert checkin_cancelled.status_code == 400
