# Architecture — PadelPro

## 1. Vue d'ensemble : une architecture 3-tiers + un micro-service

PadelPro est composé de **quatre applications indépendantes**, chacune dans son propre conteneur :

| Tier | Application | Technologie | Rôle |
| --- | --- | --- | --- |
| Présentation | `frontend/` | React 18 + Vite + TypeScript, servi par Nginx | Site public (accueil, terrains, réservation, à propos, contact) et espace staff avec connexion |
| Métier | `backend/` | FastAPI + SQLAlchemy 2 + Pydantic 2 + bcrypt | API REST JSON, règles métier (prix, chevauchement, codes promo, statuts), connexion et rôles du staff |
| Données | PostgreSQL 16 | `database/init.sql` | Terrains, clients, codes promo, réservations, messages de contact, comptes staff et sessions |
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
| `UnauthorizedError` | 401 | Pas de jeton, jeton expiré, mauvais mot de passe |
| `ForbiddenError` | 403 | Un réceptionniste appelle une route du SuperAdmin |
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

### 3.3 Connexion du staff et protection des routes

```mermaid
sequenceDiagram
  actor A as Réceptionniste
  participant F as Frontend (LoginPage, apiClient)
  participant R as Routeur auth
  participant S as AuthService
  participant DB as PostgreSQL

  A->>F: Identifiant + mot de passe
  F->>R: POST /api/auth/login
  R->>S: login(username, password)
  S->>DB: SELECT ... FROM admins WHERE username = ...
  S->>S: bcrypt.checkpw(mot de passe, password_hash)
  alt identifiant inconnu, mauvais mot de passe ou compte désactivé
    S-->>F: 401 « Identifiant ou mot de passe incorrect. »
  else correct
    S->>S: jeton = secrets.token_urlsafe(32)
    S->>DB: INSERT admin_sessions (sha256(jeton), expire dans 8 h)
    S-->>F: 200 {token, expires_at, admin}
    F->>F: garde le jeton (localStorage)
  end
  Note over F,R: Ensuite, chaque appel staff envoie « Authorization: Bearer jeton »
  F->>R: GET /api/reservations
  R->>S: get_current_admin → current_admin(jeton)
  S->>DB: session valide pour sha256(jeton) ?
  alt session absente ou expirée
    R-->>F: 401 → le frontend efface le jeton et ouvre /admin/login?expired=1
  else session valide
    R-->>F: 200 JSON
  end
```

Côté backend, la protection tient en deux **dépendances FastAPI** (`app/dependencies.py`) :

- `get_current_admin` : lit l'en-tête `Authorization: Bearer ...` et renvoie le compte connecté, ou 401 ;
- `require_super_admin` : appelle la précédente puis vérifie le rôle, ou 403.

Elles sont posées sur un routeur entier (`dependencies=[Depends(get_current_admin)]`) ou sur une
seule route (`DELETE /api/reservations/{id}` → `require_super_admin`). Les routeurs publics
(`bookings`, `health`, lecture des terrains, envoi d'un message) n'en ont pas. Le tableau complet
des accès est dans [api.md](api.md#authentification-et-rôles).

Le premier SuperAdmin est créé au démarrage (`app/bootstrap.py`, appelé par le `lifespan` de
`main.py`) à partir de `ADMIN_USERNAME` / `ADMIN_PASSWORD`, seulement si la table `admins` est
vide : aucun mot de passe, même haché, n'est écrit dans le dépôt.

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
FastAPI dans `app/main.py`. Aucune origine n'est codée en dur, et `*` n'est pas utilisé pour les
origines. Les en-têtes sont autorisés, dont `Authorization` qui transporte le jeton du staff.

## 6. Frontend

| Dossier | Rôle |
| --- | --- |
| `src/models/` | Types TypeScript identiques aux schémas JSON de l'API |
| `src/services/` | `apiClient.ts` est **le seul fichier qui appelle `fetch`** (il ajoute le jeton du staff) ; un service par ressource (`courtService`, `reservationService`, `authService`…) ; `tokenStorage.ts` garde le jeton |
| `src/auth/` | `AuthContext` : compte connecté, `login()`, `logout()`, partagés par toutes les pages |
| `src/components/` | Mises en page `SiteLayout` (en-tête + pied de page du site public) et `AdminLayout` (barre latérale du staff) ; `RequireAuth` (garde des routes `/admin`) ; `StatusBadge`, `ScoreBadge`, `ErrorMessage`, `ConfirmDialog`, `Modal`, `Icon`, `IconButton`, `CountUp`, `TopClientsCard` ; `home/` : les grandes sections de l'accueil (`HeroVideo`, `CourtStack`, `RacketStory`, `RacketCanvas`) |
| `src/pages/` | Une page par route ; `pages/admin/` pour l'espace staff |
| `src/hooks/` | `useScrollReveal` : apparition des sections au défilement ; `useScrollProgress` : avancement du défilement dans une section ; `useSmoothScroll` : défilement fluide (Lenis) du site public |
| `src/three/` | `racketModel.ts` : raquette de padel construite en code (three.js) ; `studio.ts` : rendu et éclairage |
| `src/styles/` | Thème sombre et feuilles de style reprises du site d'origine (`site`, `home`, `courts`, `booking`, `about`, `contact`, `admin`) + `shop.css` (boutique) et `app.css` pour les éléments propres à cette version |

Routes : le site public (`/`, `/courts`, `/shop`, `/booking`, `/about`, `/contact`) est rendu dans
`SiteLayout`. L'espace staff (`/admin/...`) est entouré de `RequireAuth` : sans compte connecté,
l'utilisateur est envoyé vers `/admin/login`, puis ramené à la page demandée. Les pages
`promo-codes` et `staff` exigent en plus le rôle SuperAdmin ; un réceptionniste ne voit pas leurs
liens et voit les terrains en lecture seule. Dans la page Boutique, il enregistre les ventes et
les livraisons (boutons − / +) mais ne crée ni ne modifie d'article. Ces contrôles côté navigateur
ne servent qu'au confort : la vraie protection est faite par l'API (401 / 403).

Animations de la page d'accueil (US-19) :

- **Principe** : une section plus haute que l'écran contient un bloc `position: sticky`. Pendant
  que la section défile, le bloc reste à l'écran et `useScrollProgress` écrit l'avancement (0 → 1)
  dans la variable CSS `--p`. Les styles en déduisent les positions : aucun rendu React pendant
  le défilement.
- **Raquette 3D** : `RacketCanvas` lit le même avancement pour tourner la raquette, écarter ses
  quatre pièces, puis montrer les trois modèles de la boutique. three.js est dans un fichier à
  part, téléchargé seulement à l'approche de la section, et la scène ne se dessine que si elle
  est visible.
- **Réglage « moins d'animations »** du système (`prefers-reduced-motion`) ou navigateur sans
  WebGL : la vidéo ne démarre pas seule, rien ne bouge au défilement et la section raquette
  s'affiche à plat avec des images. Un bouton permet toujours de lire ou d'arrêter la vidéo.
- **Fenêtres ouvertes** : quand une fiche verrouille la page (`overflow: hidden`), Lenis s'arrête
  pour ne pas faire défiler le fond.
- L'ordre des raquettes de l'accueil dépend du nom de leur image (`racket-silver`, `racket-lime`,
  `racket-gold`) : si le staff change l'image d'une raquette, elle disparaît de cette section.

Règles d'interface de l'espace staff (US-18) :

- **Actions en icônes** (`IconButton`) : chaque icône a un `aria-label` (lu par les lecteurs
  d'écran) et une infobulle au survol ou au clavier ; une légende est affichée au-dessus du
  tableau des réservations.
- **Une couleur = un sens** : vert pour confirmer ou ouvrir, violet pour terminer, orange pour
  annuler, fermer ou désactiver, rouge pour supprimer, gris pour voir ou modifier.
- **Emplacements fixes** : une action absente laisse un espace vide (`IconSlot`), donc chaque
  icône reste dans la même colonne d'une ligne à l'autre ; la colonne Actions reste visible
  quand le tableau défile sur petit écran.
- **Zones de clic** de 36 px (44 px sur écran tactile) et contour visible au clavier (`:focus-visible`).
- **Actions risquées confirmées** : annuler une réservation ou supprimer quoi que ce soit ouvre
  une boîte de confirmation dont le bouton sûr (« Garder… ») a le focus ; Échap annule.
- **Formulaires dans une fenêtre** (`Modal`) : Échap ferme, le premier champ reçoit le focus,
  puis le focus revient au bouton qui l'a ouverte.

Les pages appellent les services, jamais `fetch` directement. Les erreurs de l'API
(`{"detail": "..."}`) sont transformées en `ApiError` et affichées en français ; les champs
fautifs d'une erreur 422 sont entourés en rouge.
