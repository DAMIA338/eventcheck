from fastapi import APIRouter

router = APIRouter(tags=["Health"])


@router.get("/health", summary="Vérification de l'état du serveur")
def health_check() -> dict[str, str]:
    """Return service health status."""
    return {"status": "ok"}
