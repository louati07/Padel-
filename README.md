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
| Frontend | React + Vite + TypeScript + react-router-dom ; three.js (3D) et Lenis (défilement fluide) sur le site public | React 18.3 · Vite 8 · TypeScript 5.9 · Node 20 · three 0.188 · Lenis 1.3 |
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
| COULD | Connexion du staff, rôles SuperAdmin / Réceptionniste, gestion des comptes | ✅ |
| COULD | Page Contact : messages enregistrés et lus dans l'espace staff | ✅ |
| COULD | Design du site d'origine : accueil, terrains (filtres, fiche), réservation par étapes, à propos | ✅ |
| COULD | Fiche détaillée d'une réservation, planning du jour, répartition du mois par statut | ✅ |
| COULD | Boutique (raquettes, balles, grips, sacs, accessoires) : catalogue public, gestion des articles et du stock par le staff | ✅ |
| COULD | « Top fans » : classement des clients les plus fidèles au tableau de bord | ✅ |
| COULD | Espace staff : actions en icônes avec infobulles, terrains présentés en cartes avec photo | ✅ |
| COULD | Page d'accueil animée : vidéo d'ouverture, défilement fluide, terrains en cartes superposées, raquette 3D qui se démonte | ✅ |
| WON'T | Envoi d'e-mails (SMTP), paiement en ligne (y compris pour la boutique), application mobile | — |

Backlog complet : [docs/matrice_moscow_backlog.md](docs/matrice_moscow_backlog.md).

## Lancement en une commande (Docker)

Prérequis : Docker Desktop (ou Docker Engine + docker compose v2).

```bash
cp .env.example .env        # puis remplacer chaque change_me par un mot de passe de votre choix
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

### Connexion à l'espace staff

Ouvrir http://localhost:4200/admin (ou le lien « Espace staff » en bas du site). Les
identifiants sont **ceux que vous avez choisis dans votre `.env`** :

- identifiant : `ADMIN_USERNAME` ;
- mot de passe : `ADMIN_PASSWORD`.

Ce premier compte (rôle SuperAdmin) est créé par l'API à son démarrage **si aucun compte
n'existe encore** ; aucun compte ni mot de passe n'est écrit dans le dépôt. Le SuperAdmin crée
ensuite les comptes des réceptionnistes depuis la page **Comptes staff**.

> Modifier `ADMIN_PASSWORD` après le premier démarrage ne change pas le compte existant :
> changez le mot de passe depuis la page Comptes staff, ou repartez d'une base vide
> (`docker compose down -v`).

| Rôle | Peut faire |
| --- | --- |
| Réceptionniste | Réservations (créer, modifier, confirmer, annuler), clients, tableau de bord, messages, terrains en lecture |
| SuperAdmin | Tout, plus : terrains (création, modification, suppression), suppression d'une réservation, codes promo, comptes staff |

## Lancement en développement (sans Docker pour le code)

```bash
# 1. Base de données seule (dans Docker)
cp .env.example .env               # même mot de passe dans DB_PASSWORD et DATABASE_URL
docker compose up -d postgres

# 2. Service de scoring (terminal 1)
cd ai_service
pip install -r requirements.txt
uvicorn scoring_service:app --reload --port 8000

# 3. Backend (terminal 2) — lit DATABASE_URL, AI_SERVICE_URL et ADMIN_* dans ../.env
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
cd backend && python -m pytest -v        # 72 tests : prix, règles métier, routes HTTP, connexion et rôles, boutique, top clients
cd frontend && npm run build             # vérification stricte des types TypeScript + build
```

Les tests du backend n'ont besoin **ni de base de données ni de réseau** : les repositories sont
remplacés par des Mocks et les routes sont testées avec `TestClient` et `dependency_overrides`.
Chaque test suit le motif AAA (Arrange / Act / Assert). Le workflow
[`.github/workflows/tests.yml`](.github/workflows/tests.yml) les lance à chaque push et Pull Request.

## API (résumé)

Toutes les routes sont préfixées par `/api`. Erreurs au format `{"detail": "message en français"}`.
Les routes du staff demandent l'en-tête `Authorization: Bearer <jeton>` (obtenu par
`POST /api/auth/login`). Documentation complète avec exemples et tableau des accès par rôle :
[docs/api.md](docs/api.md) et Swagger sur `/docs` (bouton **Authorize**).

| Ressource | Routes |
| --- | --- |
| Terrains | `GET/POST /api/courts` · `GET/PUT/DELETE /api/courts/{id}` |
| Clients | `GET/POST /api/clients` · `GET/PUT/DELETE /api/clients/{id}` |
| Réservations | `GET/POST /api/reservations` · `GET/PUT/DELETE /api/reservations/{id}` · `PATCH /api/reservations/{id}/status` · `GET /api/reservations/{id}/score` |
| Réservation publique | `POST /api/bookings` |
| Codes promo | `GET/POST /api/promo-codes` · `PATCH/DELETE /api/promo-codes/{id}` |
| Boutique | `GET /api/products` (public) · `GET /api/products/{id}` (public) · `POST /api/products` · `PUT/DELETE /api/products/{id}` · `PATCH /api/products/{id}/stock` |
| Statistiques | `GET /api/stats/dashboard` · `GET /api/stats/top-clients` |
| Messages de contact | `POST /api/contact-messages` (public) · `GET /api/contact-messages` · `DELETE /api/contact-messages/{id}` |
| Connexion | `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` |
| Comptes staff | `GET/POST /api/admins` · `PUT/DELETE /api/admins/{id}` |
| Santé | `GET /api/health` |

Codes HTTP : 200, 201 (création), 204 (suppression), 400 (règle métier), 401 (non connecté),
403 (rôle insuffisant), 404, 409 (conflit : créneau déjà pris, transition de statut impossible,
doublon, stock insuffisant), 422 (validation), 503 (scoring indisponible).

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
├── frontend/           SPA React : src/{models,services,auth,components,hooks,three,utils,pages,styles}, public/{images,video}, nginx.conf
├── database/init.sql   Schéma PostgreSQL + données de départ
├── docs/               Cadrage, MoSCoW, modèle de données, architecture, API, scoring, équipe, soutenance
├── .github/            Modèle de Pull Request + workflow de tests
├── docker-compose.yml  Les 4 services (postgres, ai-service, backend, frontend)
└── .env.example        Variables à copier dans .env (jamais commité)
```

## Limites et perspectives

- La connexion du staff est volontairement simple (jeton en base, 8 h) : pas de
  « mot de passe oublié », pas de limite du nombre d'essais, jeton gardé dans le `localStorage`
  du navigateur. Perspectives : limiter les essais de connexion, cookie `HttpOnly`.
- Les messages de contact sont enregistrés mais **aucun e-mail n'est envoyé** ; le staff répond
  depuis sa propre messagerie (lien « Répondre »).
- Pas de paiement en ligne ni d'envoi de SMS (hors périmètre). La **boutique** est un catalogue :
  le client voit les prix et le stock, puis demande l'article via la page Contact et le paie à
  l'accueil ; le staff enregistre la vente (stock − 1). Perspective : commandes « click & collect ».
- Le classement « Top fans » ne compte que les réservations confirmées ou terminées ; avec les
  13 réservations de démonstration il reste court (un client à 3 venues, les autres à 1).
- Les images de la boutique (`frontend/public/images/store/`) sont originales et sans marque
  réelle : dessins SVG pour les accessoires, rendus de notre modèle 3D pour les trois raquettes.
- Les chiffres de l'accueil (500+ membres, 50+ tournois, 12 coachs) sont des textes de
  présentation ; seul le nombre de terrains vient de la base.
- Les **photos des terrains** (`frontend/public/images/court-*.jpg`) et les textes de présentation
  viennent du projet d'origine ; leurs droits d'utilisation sont à vérifier avant toute mise en
  ligne publique. Les photos et la vidéo de l'accueil ont leurs sources ci-dessous.
  Les noms de l'équipe sur la page « À propos » sont fictifs.
- Le score de priorité est une règle simple et explicable, pas un modèle appris ;
  il pourrait être ajusté avec les vraies données du club.
- Une seule devise (TND) et un seul club.

## Crédits de la page d'accueil

| Fichier (`frontend/public/`) | Source |
| --- | --- |
| `video/hero.mp4`, `video/hero-mobile.mp4` | Vidéo fournie et montée par l'équipe, puis compressée. Le nom du fichier d'origine correspond à la vidéo Pexels n° 13737627 (*source et licence à confirmer par l'équipe*) |
| `images/home/rackets.webp` | Pexels, photo n° 39558863 |
| `images/home/coach.webp` | Pexels, photo n° 35248288 — Anhelina Vasylyk |
| `images/home/smash.webp` | Unsplash, photo `aYTK2HNocNw` — Vincenzo Morelli |
| `images/home/net.webp` | Unsplash, photo `3sSbRisCnmE` — Oskar Hagberg |
| Raquettes 3D | Modélisées en code pour ce projet (`frontend/src/three/racketModel.ts`), sans marque réelle |

## Origine du projet

Le sujet et le modèle de données sont adaptés d'un projet académique antérieur d'un membre de
l'équipe (application Django), entièrement ré-implémenté pour ce cours avec l'architecture
demandée. *(Formulation à valider par l'équipe avec l'enseignant.)*
