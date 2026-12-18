import httpx
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.enums import EventStatus, UserRole
from app.models.user import User
from app.models.event import Event
from app.schemas.event import EventCreate, EventResponse, EventStatusUpdate
from app.services import event_service

router = APIRouter(prefix="/events", tags=["Events"])


@router.get(
    "/",
    response_model=list[EventResponse],
    summary="Lister les événements avec filtres",
)
def list_events(
    city: str | None = Query(default=None, description="Filtrer par ville"),
    search: str | None = Query(
        default=None, description="Recherche par titre, lieu ou description"
    ),
    event_status: EventStatus | None = Query(
        default=None,
        alias="status",
        description="Filtrer par statut (DRAFT, PUBLISHED, CANCELLED, COMPLETED)",
    ),
    organizer_id: int | None = Query(default=None, description="Filtrer par organisateur"),
    db: Session = Depends(get_db),
) -> list[EventResponse]:
    """Return filtered events with eager-loaded organizer details."""
    events = event_service.list_events(
        db=db,
        city=city,
        search=search,
        event_status=event_status,
        organizer_id=organizer_id,
    )
    return [EventResponse.model_validate(event) for event in events]


@router.get(
    "/{event_id}",
    response_model=EventResponse,
    summary="Obtenir le détail d'un événement",
)
def get_event(event_id: int, db: Session = Depends(get_db)) -> EventResponse:
    """Return a single event by its ID."""
    event = event_service.get_event(db, event_id)
    return EventResponse.model_validate(event)


@router.post(
    "/",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Créer un nouvel événement (Organisateur / Admin)",
)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ORGANIZER, UserRole.ADMIN])),
) -> EventResponse:
    """Create a new event in DRAFT state."""
    event = event_service.create_event(db, payload, current_user)
    return EventResponse.model_validate(event)


@router.patch(
    "/{event_id}/status",
    response_model=EventResponse,
    summary="Changer le statut d'un événement (machine à états stricte)",
)
def update_event_status(
    event_id: int,
    payload: EventStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ORGANIZER, UserRole.ADMIN])),
) -> EventResponse:
    """Transition an event status according to the strict lifecycle rules."""
    event = event_service.transition_event_status(db, event_id, payload.status, current_user)
    return EventResponse.model_validate(event)


WEATHER_LABELS = {
    0: "Ciel dégagé ☀️",
    1: "Plutôt dégagé 🌤️",
    2: "Partiellement nuageux ⛅",
    3: "Couvert ☁️",
    45: "Brouillard 🌫️",
    51: "Bruine légère 🌦️",
    61: "Pluie légère 🌧️",
    63: "Pluie modérée 🌧️",
    65: "Forte pluie 🌧️",
    71: "Neige ❄️",
    80: "Averses 🌦️",
    95: "Orage ⛈️",
}

@router.get("/{event_id}/weather")
async def get_event_weather(event_id: int, db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Événement introuvable")

    async with httpx.AsyncClient(timeout=8.0) as client:
        # 1. Convertir le nom de la ville en coordonnées GPS
        geo_res = await client.get(
            "https://geocoding-api.open-meteo.com/v1/search",
            params={"name": event.city, "count": 1, "language": "fr", "format": "json"},
        )
        geo_data = geo_res.json()
        if not geo_data.get("results"):
            return {"available": False, "message": "Ville non trouvée"}

        lat = geo_data["results"][0]["latitude"]
        lon = geo_data["results"][0]["longitude"]

        # 2. Vérifier si la date est dans la limite des 16 jours de prévision
        today = datetime.now(timezone.utc).date()
        event_day = event.event_date.date()
        days_ahead = (event_day - today).days

        if days_ahead < 0 or days_ahead > 15:
            return {
                "available": False,
                "message": "Prévisions indisponibles (date à plus de 16 jours ou passée)",
            }

        # 3. Récupérer la météo pour la date exacte de l'événement
        date_str = event_day.isoformat()
        weather_res = await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "daily": "weathercode,temperature_2m_max,temperature_2m_min",
                "start_date": date_str,
                "end_date": date_str,
                "timezone": "auto",
            },
        )
        w_data = weather_res.json().get("daily", {})
        if not w_data.get("weathercode"):
            return {"available": False, "message": "Météo indisponible"}

        code = w_data["weathercode"][0]
        return {
            "available": True,
            "city": event.city,
            "date": date_str,
            "temp_min": w_data["temperature_2m_min"][0],
            "temp_max": w_data["temperature_2m_max"][0],
            "condition": WEATHER_LABELS.get(code, "Variable 🌤️"),
        }