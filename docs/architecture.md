# Architecture — PadelPro

## 1. Vue d'ensemble : une architecture 3-tiers + un micro-service

PadelPro est composé de **quatre applications indépendantes**, chacune dans son propre conteneur :

| Tier | Application | Technologie | Rôle |
| --- | --- | --- | --- |
| Présentation | `frontend/` | React 18 + Vite + TypeScript, servi par Nginx | Pages publiques (terrains, réservation) et espace staff |
| Métier | `backend/` | FastAPI + SQLAlchemy 2 + Pydantic 2 | API REST JSON, règles métier (prix, chevauchement, codes promo, statuts) |
| Données | PostgreSQL 16 | `database/init.sql` | Stockage des terrains, clients, codes promo et réservations |
| Décision | `ai_service/` | FastAPI + Pydantic 2 | Calcul du score de priorité de confirmation (0–100) |

```mermaid
flowchart LR
  U[Navigateur] -->|HTTP| F[Frontend React SPA<br/>:4200 Nginx / :3000 dev]
  F -->|REST JSON| B[Backend FastAPI<br/>:8080]
  B -->|SQLAlchemy / psycopg| D[(PostgreSQL 16<br/>:5432)]
  B -->|REST JSON httpx| S[Service de scoring FastAPI<br/>:8000]
```

Règles importantes :

- le **frontend ne parle qu'au backend**, uniquement en REST JSON ;
- seul le **backend** accède à la base de données ;
- le **service de scoring ne connaît pas la base** : le backend lui envoie des nombres déjà calculés
  et reçoit un score. Si le service est arrêté, le reste de l'application continue de fonctionner
  (le badge affiche « Scoring indisponible »).

## 2. Découpage en couches du backend

```mermaid
flowchart TD
  R["routers/<br/>HTTP : lit la requête, appelle le service,<br/>traduit les exceptions en codes HTTP"]
  S["services/<br/>règles métier : prix, chevauchement, codes promo,<br/>transitions de statut, appel du scoring"]
  Rep["repositories/<br/>toutes les requêtes SQLAlchemy<br/>(seule couche qui touche la session)"]
  M["models/<br/>classes ORM, copie fidèle de init.sql"]
  Sc["schemas/<br/>DTO Pydantic des requêtes et réponses"]
  R --> S --> Rep --> M
  R -.utilise.-> Sc
  S -.renvoie.-> Sc
```

| Couche | Dossier | Ce qu'elle a le droit de faire |
| --- | --- | --- |
| Routeurs | `app/routers/` | Déclarer les routes, valider l'entrée (Pydantic), appeler **un** service. Aucune logique métier, aucune requête SQL. |
| Services | `app/services/` | Appliquer les règles R1–R14, renvoyer des DTO (jamais d'objets ORM). Reçoivent leurs repositories dans le constructeur → faciles à tester avec des Mocks. |
| Repositories | `app/repositories/` | Exécuter les requêtes SQLAlchemy (`select`, `add`, `commit`, `delete`). Aucune règle métier. |
| Modèles | `app/models/` | Classes ORM typées (`Mapped[...]`) qui reflètent les tables. Les tables sont créées par `init.sql`, pas par `create_all`. |
| Schémas | `app/schemas/` | Classes Pydantic : validation des entrées, format JSON des sorties (argent en nombre à 2 décimales, heures `HH:MM`). |

Les erreurs métier sont des exceptions Python (`app/exceptions.py`). Un seul gestionnaire,
`routers/errors.py`, les traduit en codes HTTP :

| Exception | Code HTTP | Exemple |
| --- | --- | --- |
| `NotFoundError` | 404 | Terrain #99 introuvable |
| `BusinessRuleError` | 400 | Fin avant début, date passée, code promo invalide, terrain inactif |
| `ConflictError` | 409 | Créneau déjà réservé, transition de statut impossible, doublon |
| `ScoringUnavailableError` | 503 | Service de scoring arrêté |
| (validation Pydantic) | 422 | E-mail mal formé, champ manquant |

## 3. Diagrammes de séquence

### 3.1 Réservation publique (`POST /api/bookings`)

```mermaid
sequenceDiagram
  actor J as Joueur
  participant F as Frontend (BookingPage)
  participant R as Routeur bookings
  participant S as ReservationService
  participant Rep as Repositories
  participant DB as PostgreSQL

  J->>F: Remplit le formulaire et clique « Réserver »
  F->>R: POST /api/bookings (JSON)
  R->>R: Validation Pydantic (422 si invalide)
  R->>S: create_booking(data)
  S->>Rep: clients.get_by_email(email)
  Rep->>DB: SELECT ... FROM clients
  alt client inconnu (R9)
    S->>S: crée le client (Prénom, NOM)
  end
  S->>S: R1 fin > début, R12 date non passée
  S->>Rep: courts.get(court_id)
  S->>S: R10 terrain actif ? (404 / 400)
  opt code promo saisi
    S->>Rep: promos.get_by_code(CODE)
    S->>S: R5/R11 existe, non utilisé, même e-mail ? (400 sinon)
  end
  S->>Rep: reservations.list_for_court_on_date(court, date)
  S->>S: R2 chevauchement ? (409 sinon)
  S->>S: R3–R6 prix en Decimal, arrondi au centime
  S->>Rep: reservations.save(reservation) + promo.is_used = true (R7)
  Rep->>DB: INSERT + UPDATE + COMMIT (une seule transaction)
  S-->>R: BookingResult (DTO)
  R-->>F: 201 Created + JSON
  F-->>J: « Réservation #14 enregistrée : ... = 120.00 TND »
```

### 3.2 Score de priorité (`GET /api/reservations/{id}/score`)

```mermaid
sequenceDiagram
  participant F as Frontend (ScoreBadge)
  participant R as Routeur reservations
  participant S as ReservationService
  participant Rep as ReservationRepository
  participant C as ScoringClient (httpx)
  participant AI as Service de scoring :8000

  F->>R: GET /api/reservations/13/score
  R->>S: get_score(13)
  S->>Rep: get(13) (404 si absente)
  S->>Rep: count_for_client(client, "Completed")
  S->>Rep: count_for_client(client, "Cancelled")
  S->>S: jours avant la date, durée en heures
  S->>C: compute_score(payload)
  C->>AI: POST /calculer-score (timeout 3 s)
  alt service disponible
    AI-->>C: 200 {score_priorite: 80, niveau: "HAUTE", ...}
    C-->>S: dict
    S-->>R: ScoreResult
    R-->>F: 200 JSON → badge « HAUTE · 80 »
  else service arrêté / timeout
    C-->>S: ScoringUnavailableError
    R-->>F: 503 {"detail": "Service de scoring indisponible"}
    F->>F: badge gris « Scoring indisponible »
  end
```

## 4. Ports

| Service | Conteneur | Port dans le conteneur | Port sur la machine hôte | URL |
| --- | --- | --- | --- | --- |
| Frontend (Nginx) | `padelpro_ui` | 80 | 4200 | http://localhost:4200 |
| Frontend (dev Vite) | — | — | 3000 | http://localhost:3000 |
| Backend | `padelpro_api` | 8080 | 8080 | http://localhost:8080/docs |
| Scoring | `padelpro_ai` | 8000 | 8000 | http://localhost:8000/docs |
| PostgreSQL | `padelpro_db` | 5432 | `DB_PORT` (5432 par défaut) | — |

Dans le réseau Docker, les conteneurs se joignent par **nom de service** : le backend utilise
`postgres:5432` et `http://ai-service:8000`. `localhost` à l'intérieur d'un conteneur désigne le
conteneur lui-même, jamais un autre service.

Le frontend, lui, tourne dans le **navigateur de l'utilisateur** (sur la machine hôte) : il appelle
donc l'API via `http://localhost:8080` (variable `VITE_API_URL`, fixée au moment du build).

`docker compose` démarre les services dans l'ordre grâce à `depends_on` :
le backend attend que PostgreSQL soit **healthy** (`pg_isready` réussit) avant de démarrer.

## 5. CORS

Le navigateur applique la règle « même origine » : une page chargée depuis
`http://localhost:4200` n'a pas le droit de lire une réponse de `http://localhost:8080`
(port différent = origine différente), **sauf si le serveur l'autorise**.

Avant certaines requêtes (`POST` JSON, `PUT`, `PATCH`, `DELETE`), le navigateur envoie une requête
`OPTIONS` dite *preflight*. Le backend répond avec l'en-tête `Access-Control-Allow-Origin` si
l'origine fait partie de la liste autorisée.

Dans PadelPro, la liste vient de la variable d'environnement `CORS_ORIGINS`
(`http://localhost:4200,http://localhost:3000` par défaut) et est donnée au `CORSMiddleware` de
FastAPI dans `app/main.py`. Aucune origine n'est codée en dur, et `*` n'est pas utilisé.

## 6. Frontend

| Dossier | Rôle |
| --- | --- |
| `src/models/` | Types TypeScript identiques aux schémas JSON de l'API |
| `src/services/` | `apiClient.ts` est **le seul fichier qui appelle `fetch`** ; un service par ressource (`courtService`, `reservationService`…) |
| `src/components/` | Composants réutilisables : `Navbar`, `StatusBadge`, `ScoreBadge`, `ErrorMessage`, `ConfirmDialog` |
| `src/pages/` | Une page par route ; `pages/admin/` pour l'espace staff |
| `src/styles/global.css` | Thème sombre repris du design d'origine |

Les pages appellent les services, jamais `fetch` directement. Les erreurs de l'API
(`{"detail": "..."}`) sont transformées en `ApiError` et affichées en français ; les champs
fautifs d'une erreur 422 sont entourés en rouge.
