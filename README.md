# PadelPro

> Application web de réservation de terrains de padel. Un score de priorité, calculé et expliqué,
> aide l'accueil du club à décider quelles réservations confirmer en premier.

[![Tests](../../actions/workflows/tests.yml/badge.svg)](../../actions/workflows/tests.yml)
![Version 1.0.0](https://img.shields.io/badge/version-1.0.0-blue)
![Licence à définir](https://img.shields.io/badge/licence-%C3%A0%20d%C3%A9finir-lightgrey)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI 0.168](https://img.shields.io/badge/FastAPI-0.168-009688?logo=fastapi&logoColor=white)
![React 18](https://img.shields.io/badge/React-18-20232A?logo=react&logoColor=61DAFB)
![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker Compose v2](https://img.shields.io/badge/Docker-Compose%20v2-2496ED?logo=docker&logoColor=white)

Projet Fédérateur d'Ingénierie Logicielle, IRM 2A, semestre 1.

## Aperçu

Un club qui prend ses réservations par téléphone, WhatsApp ou cahier subit des doubles
réservations, des annulations tardives et des codes promo mal suivis. PadelPro déplace ces
contrôles dans une API.

**Pour les joueurs**

- Liste des terrains actifs, avec surface et tarif horaire.
- Réservation en ligne sans créer de compte, avec code promo facultatif.
- Boutique en consultation (prix et stock) et formulaire de contact.

**Pour le personnel du club**

- Réservations : filtres, ajout, modification, confirmation, annulation.
- Score de priorité de 0 à 100 et recommandation sur chaque réservation en attente.
- Gestion des terrains, des clients, des codes promo et du stock de la boutique.
- Tableau de bord : activité, chiffre d'affaires, planning du jour, meilleurs clients.
- Connexion avec deux rôles : Réceptionniste et SuperAdmin.

**Côté technique**

- Un créneau déjà occupé est refusé par l'API (`409`).
- Le prix et la remise sont calculés par le serveur, avec `Decimal`.
- 90 tests automatiques, sans base de données ni réseau.

Backlog et priorités : [docs/matrice_moscow_backlog.md](docs/matrice_moscow_backlog.md).

### Architecture

```mermaid
flowchart LR
  U[Navigateur] -->|HTTP| F[Frontend React<br/>:4200]
  F -->|REST JSON| B[Backend FastAPI<br/>:8080]
  B -->|SQLAlchemy| D[(PostgreSQL 16<br/>:5432)]
  B -->|REST JSON| S[Service de scoring<br/>:8000]
```

Dans le backend, une requête traverse `routers/` (HTTP), `services/` (règles métier),
`repositories/` (requêtes SQL) puis `models/` (tables). Si le service de scoring est arrêté, le
reste de l'application fonctionne. Détails : [docs/architecture.md](docs/architecture.md).

### Limites connues

- Pas de paiement en ligne, d'envoi d'e-mail ou de SMS. La boutique est un catalogue : l'achat se
  fait à l'accueil.
- Connexion du personnel volontairement simple : jeton valable 8 h, gardé dans le `localStorage`,
  sans limite du nombre d'essais ni « mot de passe oublié ».
- Le score est une règle fixe et explicable, pas un modèle appris.
- Un seul club, une seule devise (TND).
- Données de présentation : les chiffres de l'accueil (membres, tournois, coachs) et les noms de la
  page « À propos » sont fictifs.

## Stack technique

| Couche | Technologies |
| --- | --- |
| Frontend | React 18.3, TypeScript 5.9, Vite 8, react-router-dom 7, three.js 0.188 (3D), Lenis 1.3 (défilement) |
| Backend | Python 3.12, FastAPI 0.168, SQLAlchemy 2.1, Pydantic 2.14, psycopg 3.3, httpx, bcrypt |
| Service de scoring | Python 3.12, FastAPI 0.168, Pydantic 2.14 |
| Base de données | PostgreSQL 16 (`postgres:16-alpine`) |
| Tests | pytest 9.2, `unittest.mock`, `TestClient` de FastAPI |
| Déploiement | Docker Compose v2, images multi-étapes, Nginx pour le frontend |
| Intégration continue | GitHub Actions ([tests.yml](.github/workflows/tests.yml)) |

## Prérequis et installation

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), ou Docker Engine avec Compose v2
- Seulement pour développer sans Docker : Python 3.12 et Node.js 20.19 ou plus récent

### Démarrage avec Docker

**1. Cloner le dépôt** (remplacer l'adresse par celle du dépôt de l'équipe)

```bash
git clone https://github.com/VOTRE-COMPTE/padelpro-federateur.git
cd padelpro-federateur
```

**2. Créer le fichier `.env`**

```bash
cp .env.example .env
```

Remplacer ensuite chaque `change_me` par un mot de passe de votre choix. Le fichier `.env` n'est
jamais commité.

| Variable | Rôle |
| --- | --- |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Base PostgreSQL créée au premier démarrage |
| `DB_PORT` | Port de PostgreSQL sur votre machine. À changer si 5432 est déjà pris |
| `CORS_ORIGINS` | Adresses du site autorisées à appeler l'API |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Premier compte SuperAdmin (mot de passe de 8 caractères minimum) |
| `DATABASE_URL`, `AI_SERVICE_URL` | Utilisées seulement pour lancer l'API sans Docker |

**3. Lancer l'application**

```bash
docker compose up --build
```

| Service | Adresse |
| --- | --- |
| Site public | http://localhost:4200 |
| Espace staff | http://localhost:4200/admin |
| Documentation de l'API (Swagger) | http://localhost:8080/docs |
| Documentation du scoring (Swagger) | http://localhost:8000/docs |

La base est créée et remplie par [database/init.sql](database/init.sql) au premier démarrage. Pour
repartir de zéro (**efface toutes les données**) :

```bash
docker compose down -v
docker compose up --build
```

### Développement local

La base reste dans Docker, le code tourne sur la machine. Dans `.env`, `DATABASE_URL` doit contenir
le même mot de passe que `DB_PASSWORD`, et le même port que `DB_PORT`.

```bash
# Base de données
docker compose up -d postgres
```

```bash
# Terminal 1 : service de scoring
cd ai_service
pip install -r requirements.txt
uvicorn scoring_service:app --reload --port 8000
```

```bash
# Terminal 2 : API
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```

```bash
# Terminal 3 : site sur http://localhost:3000
cd frontend
npm install
npm run dev
```

## Utilisation

### Espace staff

Se connecter sur http://localhost:4200/admin avec `ADMIN_USERNAME` et `ADMIN_PASSWORD` du fichier
`.env`. Ce compte est créé au démarrage de l'API si aucun compte n'existe. Modifier `.env` ensuite
ne change pas un compte déjà créé : utiliser la page **Comptes staff**.

| Rôle | Accès |
| --- | --- |
| Réceptionniste | Réservations, clients, tableau de bord, messages, stock de la boutique, terrains en lecture |
| SuperAdmin | Tout, plus : terrains, articles, codes promo, comptes staff, suppression d'une réservation |

### Exemples d'appels à l'API

Les commandes sont écrites pour bash (Git Bash sous Windows).

**Lister les terrains actifs**

```bash
curl "http://localhost:8080/api/courts?active=true"
```

**Réserver un terrain** (route publique)

```bash
curl -X POST http://localhost:8080/api/bookings \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "Ahmed",
    "last_name": "Ben Ali",
    "email": "ahmed.benali@email.com",
    "phone": "+216 55 111 222",
    "court_id": 1,
    "booking_date": "2030-06-15",
    "start_time": "18:00",
    "end_time": "20:00",
    "promo_code": "PADEL25"
  }'
```

Réponse `201 Created` (extrait) :

```json
{
  "reservation": {
    "id": 14,
    "status": "Pending"
  },
  "duration_hours": 2.0,
  "base_price": 160.0,
  "discount_percent": 25.0,
  "discount_amount": 40.0,
  "total_price": 120.0,
  "message": "Réservation #14 enregistrée : 2.0 h × 80.00 TND/h − 25 % = 120.00 TND"
}
```

Le même appel une deuxième fois, sans code promo, renvoie `409 Conflict` :

```json
{
  "detail": "Créneau déjà réservé : ce terrain est occupé de 18:00 à 20:00 ce jour-là."
}
```

**Se connecter, puis lire le score d'une réservation** (routes du personnel)

```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "VOTRE_MOT_DE_PASSE"}'
```

```bash
TOKEN="le-jeton-recu"
curl http://localhost:8080/api/reservations/13/score -H "Authorization: Bearer $TOKEN"
```

```json
{
  "reservation_id": 13,
  "score_priorite": 80,
  "niveau": "HAUTE",
  "recommandation": "Confirmer immédiatement : client fiable et créneau proche.",
  "details_calcul": {
    "score_base": 50,
    "bonus_fidelite": 10,
    "penalite_annulations": 0,
    "bonus_urgence": 15,
    "bonus_duree": 5,
    "score_brut": 80
  }
}
```

### Routes principales

| Ressource | Routes |
| --- | --- |
| Réservation publique | `POST /api/bookings` |
| Réservations | `GET/POST /api/reservations`, `GET/PUT/DELETE /api/reservations/{id}`, `PATCH /api/reservations/{id}/status`, `GET /api/reservations/{id}/score` |
| Terrains | `GET/POST /api/courts`, `GET/PUT/DELETE /api/courts/{id}` |
| Clients | `GET/POST /api/clients`, `GET/PUT/DELETE /api/clients/{id}` |
| Codes promo | `GET/POST /api/promo-codes`, `PATCH/DELETE /api/promo-codes/{id}` |
| Boutique | `GET/POST /api/products`, `GET/PUT/DELETE /api/products/{id}`, `PATCH /api/products/{id}/stock` |
| Statistiques | `GET /api/stats/dashboard`, `GET /api/stats/top-clients` |
| Messages | `GET/POST /api/contact-messages`, `DELETE /api/contact-messages/{id}` |
| Connexion | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Comptes staff | `GET/POST /api/admins`, `PUT/DELETE /api/admins/{id}` |
| Santé | `GET /api/health` |

Les erreurs ont toujours un champ `detail`. Codes utilisés : 400 (règle métier), 401 (non
connecté), 403 (rôle insuffisant), 404, 409 (conflit), 422 (données invalides), 503 (scoring
indisponible). Référence complète et accès par rôle : [docs/api.md](docs/api.md).

### Score de priorité

```text
score = 50 + fidélité - annulations + urgence + durée     (borné entre 0 et 100)
```

| Terme | Points |
| --- | --- |
| Fidélité | +5 par réservation terminée, 25 au maximum |
| Annulations | -10 par réservation annulée, 30 au maximum |
| Urgence | +15 à 1 jour ou moins, +10 à 3 jours ou moins, +5 à 7 jours ou moins |
| Durée | +5 à partir de 2 h |

| Score | Niveau | Action conseillée |
| --- | --- | --- |
| 75 et plus | HAUTE | Confirmer immédiatement |
| 50 à 74 | MOYENNE | Confirmer après un rappel |
| Moins de 50 | BASSE | Appeler le client avant de confirmer |

Justification des coefficients : [docs/algorithme_scoring.md](docs/algorithme_scoring.md).

### Tests

Chaque ligne se lance depuis la racine du dépôt :

```bash
(cd ai_service && python -m pytest -v)   # 18 tests : formule du score
(cd backend && python -m pytest -v)      # 72 tests : prix, règles métier, routes, rôles
(cd frontend && npm run build)           # types TypeScript et build
```

### Captures d'écran

<!-- Images à ajouter par l'équipe dans docs/screenshots/, avec exactement ces noms. -->

| Réservation | Priorités côté accueil |
| --- | --- |
| ![Formulaire de réservation](docs/screenshots/reservation.png) | ![Réservations avec badges de priorité](docs/screenshots/reservations-badges.png) |

| Swagger | Tests |
| --- | --- |
| ![Documentation Swagger de l'API](docs/screenshots/swagger.png) | ![Tests réussis dans le terminal](docs/screenshots/tests.png) |

## Structure du projet

```text
padelpro-federateur/
├── ai_service/              Service de scoring (FastAPI) et ses tests
├── backend/
│   ├── app/
│   │   ├── routers/         Routes HTTP
│   │   ├── services/        Règles métier : prix, chevauchement, statuts, connexion
│   │   ├── repositories/    Requêtes SQL
│   │   ├── models/          Tables (SQLAlchemy)
│   │   └── schemas/         Données d'entrée et de sortie (Pydantic)
│   └── tests/               Tests avec Mocks et TestClient
├── database/
│   └── init.sql             Schéma et données de départ
├── docs/                    Architecture, API, modèle de données, scoring, équipe
├── frontend/
│   ├── public/              Images et vidéo
│   └── src/
│       ├── pages/           Pages publiques et espace staff (pages/admin/)
│       ├── components/      Composants réutilisables
│       ├── services/        Appels à l'API (fetch uniquement dans apiClient.ts)
│       ├── models/          Types TypeScript
│       └── three/           Raquette 3D de l'accueil
├── .github/                 Modèle de Pull Request et workflow de tests
├── docker-compose.yml       Les 4 services : postgres, ai-service, backend, frontend
└── .env.example             Modèle de configuration
```

Modèle de données : [docs/modele_donnees.md](docs/modele_donnees.md).

## Contribuer et licence

### Contribuer

1. Créer une branche depuis `main` : aucun commit direct sur `main`.

   ```bash
   git switch -c feature/ma-fonctionnalite
   ```

2. Coder, puis lancer les [tests](#tests).
3. Faire un commit au format [Conventional Commits](https://www.conventionalcommits.org/fr/).

   ```bash
   git commit -m "feat: ajoute le filtre par terrain"
   ```

4. Vérifier qu'aucun mot de passe ni jeton n'est dans les fichiers ajoutés.
5. Ouvrir une Pull Request en suivant le
   [modèle](.github/pull_request_template.md). Un autre membre la relit avant la fusion.

### Équipe

| Membre | Rôle |
| --- | --- |
| [Membre 1] | Chef de projet, documentation |
| [Membre 2] | Backend et base de données |
| [Membre 3] | Frontend |
| [Membre 4] | Docker, tests, intégration continue |

Répartition détaillée : [docs/repartition_equipe.md](docs/repartition_equipe.md).

### Licence

**[À définir par l'équipe.]** Sans fichier `LICENSE`, tous les droits sont réservés par défaut. Les
images et la vidéo ci-dessous gardent leurs propres conditions d'utilisation.

### Crédits

| Fichier (`frontend/public/`) | Source |
| --- | --- |
| `video/hero.mp4`, `video/hero-mobile.mp4` | Vidéo fournie et montée par l'équipe. Le nom du fichier d'origine correspond à la vidéo Pexels n° 13737627 (*source et licence à confirmer*) |
| `images/home/rackets.webp` | Pexels, photo n° 39558863 |
| `images/home/coach.webp` | Pexels, photo n° 35248288, Anhelina Vasylyk |
| `images/home/smash.webp` | Unsplash, photo `aYTK2HNocNw`, Vincenzo Morelli |
| `images/home/net.webp` | Unsplash, photo `3sSbRisCnmE`, Oskar Hagberg |
| `images/court-*.jpg` | Projet d'origine (*droits à vérifier avant toute mise en ligne publique*) |
| `images/store/` | Créées pour ce projet, sans marque réelle : dessins SVG et rendus de notre modèle 3D |

### Origine du projet

Le sujet et le modèle de données sont adaptés d'un projet académique antérieur d'un membre de
l'équipe (application Django), entièrement ré-implémenté pour ce cours avec l'architecture demandée.
*(Formulation à valider par l'équipe avec l'enseignant.)*
