# PadelPro

> Application web 3-tiers de réservation de terrains de padel, avec un **score de priorité**
> qui aide la réception à décider quelles réservations confirmer en premier.

Projet Fédérateur IRM 2A – S1 · Dépôt : [lien GitHub à compléter]

## Équipe

| Membre | Rôle |
| --- | --- |
| [Membre 1] | Chef de projet / documentation |
| [Membre 2] | Développeur Backend + Base de données |
| [Membre 3] | Développeur Frontend |
| [Membre 4] | DevOps / Qualité (Docker, tests, CI) |

Détail de la répartition : [docs/repartition_equipe.md](docs/repartition_equipe.md).

## Stack technique

| Couche | Technologie | Version |
| --- | --- | --- |
| Base de données | PostgreSQL (`postgres:16-alpine`) | 16 |
| API backend | Python + FastAPI + SQLAlchemy + Pydantic + psycopg + httpx | Python 3.12 · FastAPI 0.168 · SQLAlchemy 2.1 · Pydantic 2.14 · psycopg 3.3 |
| Service de scoring | Python + FastAPI + Pydantic (micro-service séparé) | Python 3.12 · FastAPI 0.168 |
| Frontend | React + Vite + TypeScript + react-router-dom | React 18.3 · Vite 8 · TypeScript 5.9 · Node 20 |
| Tests | pytest, `unittest.mock`, `TestClient` de FastAPI | pytest 9.2 |
| Conteneurs | Docker + docker compose v2, Dockerfiles multi-étapes, Nginx pour le SPA | — |

## Architecture

```mermaid
flowchart LR
  U[Navigateur] -->|HTTP| F[Frontend React SPA<br/>:4200 Nginx / :3000 dev]
  F -->|REST JSON| B[Backend FastAPI<br/>:8080]
  B -->|SQLAlchemy / psycopg| D[(PostgreSQL 16<br/>:5432)]
  B -->|REST JSON httpx| S[Service de scoring FastAPI<br/>:8000]
```

Le backend est découpé en couches : `routers/` (HTTP) → `services/` (règles métier) →
`repositories/` (requêtes SQL) → `models/` (ORM), avec des `schemas/` Pydantic pour les entrées
et sorties. Détails, diagrammes de séquence et explication de CORS : [docs/architecture.md](docs/architecture.md).

## Fonctionnalités

| Priorité | Fonctionnalité | État |
| --- | --- | --- |
| MUST | Liste des terrains actifs (surface, tarif horaire) | ✅ |
| MUST | Réservation publique avec code promo facultatif, prix calculé par le serveur | ✅ |
| MUST | Gestion des réservations : filtres, ajout, modification, confirmation, annulation, suppression | ✅ |
| MUST | Gestion des terrains et des clients (CRUD) | ✅ |
| MUST | Score de priorité (0–100) et recommandation pour chaque réservation en attente | ✅ |
| SHOULD | Gestion des codes promo | ✅ |
| SHOULD | Tableau de bord (réservations et chiffre d'affaires du jour et du mois, clients, terrains) | ✅ |
| SHOULD | Messages d'erreur clairs, champs en rouge | ✅ |
| COULD | Image des terrains sur les cartes | ✅ |
| COULD | Connexion du staff | ❌ non réalisé (voir Limites) |
| WON'T | Formulaire de contact par e-mail, paiement en ligne, application mobile | — |

Backlog complet : [docs/matrice_moscow_backlog.md](docs/matrice_moscow_backlog.md).

## Lancement en une commande (Docker)

Prérequis : Docker Desktop (ou Docker Engine + docker compose v2).

```bash
cp .env.example .env        # puis remplacer change_me par un mot de passe de votre choix
docker compose up --build
```

| Application | URL |
| --- | --- |
| Site (public + espace staff) | http://localhost:4200 |
| API — documentation Swagger | http://localhost:8080/docs |
| Service de scoring — Swagger | http://localhost:8000/docs |

La base est créée et remplie par `database/init.sql` au **premier** démarrage du volume.
Pour repartir des données de départ : `docker compose down -v && docker compose up --build`.

> Si le port 5432 est déjà utilisé sur votre machine, changez `DB_PORT` dans `.env`
> (le port interne des conteneurs ne change pas).

## Lancement en développement (sans Docker pour le code)

```bash
# 1. Base de données seule (dans Docker)
cp .env.example .env               # même mot de passe dans DB_PASSWORD et DATABASE_URL
docker compose up -d postgres

# 2. Service de scoring (terminal 1)
cd ai_service
pip install -r requirements.txt
uvicorn scoring_service:app --reload --port 8000

# 3. Backend (terminal 2) — lit DATABASE_URL et AI_SERVICE_URL dans ../.env
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080

# 4. Frontend (terminal 3) — http://localhost:3000
cd frontend
npm install
npm run dev
```

## Tests

```bash
cd ai_service && python -m pytest -v     # 18 tests de la formule de score
cd backend && python -m pytest -v        # 35 tests : prix, règles métier, routes HTTP
cd frontend && npm run build             # vérification stricte des types TypeScript + build
```

Les tests du backend n'ont besoin **ni de base de données ni de réseau** : les repositories sont
remplacés par des Mocks et les routes sont testées avec `TestClient` et `dependency_overrides`.
Chaque test suit le motif AAA (Arrange / Act / Assert). Le workflow
[`.github/workflows/tests.yml`](.github/workflows/tests.yml) les lance à chaque push et Pull Request.

## API (résumé)

Toutes les routes sont préfixées par `/api`. Erreurs au format `{"detail": "message en français"}`.
Documentation complète avec exemples : [docs/api.md](docs/api.md) et Swagger sur `/docs`.

| Ressource | Routes |
| --- | --- |
| Terrains | `GET/POST /api/courts` · `GET/PUT/DELETE /api/courts/{id}` |
| Clients | `GET/POST /api/clients` · `GET/PUT/DELETE /api/clients/{id}` |
| Réservations | `GET/POST /api/reservations` · `GET/PUT/DELETE /api/reservations/{id}` · `PATCH /api/reservations/{id}/status` · `GET /api/reservations/{id}/score` |
| Réservation publique | `POST /api/bookings` |
| Codes promo | `GET/POST /api/promo-codes` · `PATCH/DELETE /api/promo-codes/{id}` |
| Statistiques | `GET /api/stats/dashboard` |
| Santé | `GET /api/health` |

Codes HTTP : 200, 201 (création), 204 (suppression), 400 (règle métier), 404, 409 (conflit :
créneau déjà pris, transition de statut impossible, doublon), 422 (validation), 503 (scoring indisponible).

## Score de priorité de confirmation

Le micro-service `ai_service` (`POST /calculer-score`) calcule un score de 0 à 100 pour chaque
réservation en attente :

```
score = clamp(50 + bonus_fidélité − pénalité_annulations + bonus_urgence + bonus_durée, 0, 100)
```

- fidélité : +5 par réservation terminée (max +25) ;
- annulations : −10 par annulation (max −30) ;
- urgence : +15 si le créneau est dans ≤ 1 jour, +10 si ≤ 3 jours, +5 si ≤ 7 jours ;
- durée : +5 si le créneau dure 2 h ou plus.

≥ 75 → **HAUTE** (confirmer immédiatement) · 50–74 → **MOYENNE** (confirmer après un rappel) ·
< 50 → **BASSE** (appeler le client avant). Formule, justification des coefficients et exemples :
[docs/algorithme_scoring.md](docs/algorithme_scoring.md).

## Captures d'écran

> Les images sont à ajouter par l'équipe dans `docs/screenshots/`.

| Formulaire de réservation | Réservations et badges de priorité |
| --- | --- |
| ![Formulaire de réservation](docs/screenshots/reservation.png) | ![Tableau des réservations](docs/screenshots/reservations-badges.png) |

| Swagger de l'API | Tests au vert |
| --- | --- |
| ![Swagger](docs/screenshots/swagger.png) | ![Tests](docs/screenshots/tests.png) |

## Structure du dépôt

```
padelpro-federateur/
├── backend/            API FastAPI : app/{routers,services,repositories,models,schemas}, tests/
├── ai_service/         Micro-service de scoring (scoring_service.py + tests)
├── frontend/           SPA React : src/{models,services,components,pages,styles}, nginx.conf
├── database/init.sql   Schéma PostgreSQL + données de départ
├── docs/               Cadrage, MoSCoW, modèle de données, architecture, API, scoring, équipe, soutenance
├── .github/            Modèle de Pull Request + workflow de tests
├── docker-compose.yml  Les 4 services (postgres, ai-service, backend, frontend)
└── .env.example        Variables à copier dans .env (jamais commité)
```

## Limites et perspectives

- **Pas d'authentification** : l'espace staff (`/admin`) est accessible sans connexion
  (story COULD US-09 non réalisée). Perspective : connexion par jeton avec rôles SuperAdmin / Réception.
- Pas de paiement en ligne ni d'envoi d'e-mail ou de SMS (hors périmètre).
- Le score de priorité est une règle simple et explicable, pas un modèle appris ;
  il pourrait être ajusté avec les vraies données du club.
- Une seule devise (TND) et un seul club.

## Origine du projet

Le sujet et le modèle de données sont adaptés d'un projet académique antérieur d'un membre de
l'équipe (application Django), entièrement ré-implémenté pour ce cours avec l'architecture
demandée. *(Formulation à valider par l'équipe avec l'enseignant.)*
