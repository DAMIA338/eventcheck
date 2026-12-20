# EventCheck

Plateforme full-stack de création d'événements, réservation de billets avec QR Code unique et contrôle d'accès (check-in).

## Architecture du Monorepo

```text
├── backend/                # API FastAPI (Python 3.11+, SQLAlchemy, Alembic, Pydantic v2)
│   ├── alembic/            # Migrations de base de données
│   ├── app/
│   │   ├── core/           # Configuration, sécurité (bcrypt + JWT + RBAC), connexion DB
│   │   ├── models/         # Modèles SQLAlchemy (User, Event, Ticket)
│   │   ├── schemas/        # Schémas Pydantic v2
│   │   ├── services/       # Logique métier pure (auth, events, tickets)
│   │   └── routes/         # Endpoints REST OpenAPI
│   ├── tests/              # Suite de tests pytest
│   ├── pyproject.toml      # Configuration ruff, black, pytest
│   └── seed.py             # Données de démonstration
└── frontend/               # SPA React 18+ (Vite, Tailwind CSS, React Router, Axios)
    └── src/
        ├── components/     # Composants réutilisables (Navbar, ColdStartBanner, QRCodeBadge)
        ├── context/        # AuthContext (JWT, RBAC, ProtectedRoute)
        ├── pages/          # Pages (Catalogue, Login, Register, MyTickets, Dashboard)
        └── services/       # Client Axios + détection Cold Start (> 3s)
```

## Démarrage rapide

### 1. Configuration des variables d'environnement

```bash
cp .env.example .env
```

### 2. Backend

```bash
cd backend
python -m venv venv
# Windows PowerShell : .\venv\Scripts\Activate.ps1
# Linux/macOS : source venv/bin/activate
pip install -r requirements.txt

alembic upgrade head
python seed.py
uvicorn app.main:app --reload --port 8000
```

Documentation interactive OpenAPI : `http://localhost:8000/docs`

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Application web : `http://localhost:5173`

## Comptes de démonstration (`seed.py`)

| Rôle | Email | Mot de passe |
| :--- | :--- | :--- |
| ADMIN | `admin@eventcheck.local` | `Admin1234!` |
| ORGANIZER | `organizer@eventcheck.local` | `Organizer1234!` |
| PARTICIPANT | `alice@eventcheck.local` | `Participant1234!` |
| PARTICIPANT | `bob@eventcheck.local` | `Participant1234!` |
