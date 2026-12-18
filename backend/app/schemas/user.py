from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.enums import UserRole


class UserRegister(BaseModel):
    """Input payload for user registration."""

    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=150)
    role: UserRole = Field(default=UserRole.PARTICIPANT)

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Le nom complet doit contenir au moins 2 caractères.")
        return cleaned

    @field_validator("role")
    @classmethod
    def forbid_admin_self_registration(cls, value: UserRole) -> UserRole:
        if value == UserRole.ADMIN:
            raise ValueError("L'inscription directe en tant qu'administrateur n'est pas autorisée.")
        return value


class UserLogin(BaseModel):
    """Input payload for user login."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    """Public user representation returned by API endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: UserRole
    created_at: datetime


class TokenResponse(BaseModel):
    """JWT authentication response containing access token and user metadata."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse
