# Modèle de données — PadelPro

Le schéma est défini **uniquement** dans [`database/init.sql`](../database/init.sql). Ce
fichier est exécuté automatiquement par l'image `postgres:16-alpine` au premier démarrage
(volume vide). Le backend ne crée ni ne modifie jamais les tables : les classes SQLAlchemy
reflètent exactement ce script.

Conventions : tables au pluriel en `snake_case`, clé primaire `id SERIAL`, clés étrangères
avec un comportement `ON DELETE` explicite.

## 1. Tables

### `courts` — terrains

| Champ | Type SQL | Contraintes | Description |
| --- | --- | --- | --- |
| `id` | `SERIAL` | `PRIMARY KEY` | Identifiant du terrain |
| `name` | `VARCHAR(100)` | `NOT NULL`, `UNIQUE` | Nom affiché (ex. « Court Alpha ») |
| `surface_type` | `VARCHAR(20)` | `NOT NULL`, défaut `'Indoor'`, `CHECK IN ('Indoor','Outdoor','Panoramic')` | Type de terrain |
| `hourly_rate` | `NUMERIC(8,2)` | `NOT NULL`, `CHECK > 0` | Tarif horaire en TND |
| `is_active` | `BOOLEAN` | `NOT NULL`, défaut `TRUE` | Un terrain inactif n'est pas réservable |
| `image_url` | `VARCHAR(255)` | nullable | URL d'une photo (facultatif) |

### `clients` — joueurs

| Champ | Type SQL | Contraintes | Description |
| --- | --- | --- | --- |
| `id` | `SERIAL` | `PRIMARY KEY` | Identifiant du client |
| `first_name` | `VARCHAR(100)` | `NOT NULL` | Prénom |
| `last_name` | `VARCHAR(100)` | `NOT NULL` | Nom (stocké en majuscules lors d'une réservation publique) |
| `email` | `VARCHAR(150)` | `NOT NULL`, `UNIQUE` | E-mail en minuscules ; identifie le client |
| `phone` | `VARCHAR(30)` | `NOT NULL`, défaut `''` | Téléphone |
| `created_at` | `TIMESTAMP` | `NOT NULL`, défaut `CURRENT_TIMESTAMP` | Date de création |

### `promo_codes` — codes promo

| Champ | Type SQL | Contraintes | Description |
| --- | --- | --- | --- |
| `id` | `SERIAL` | `PRIMARY KEY` | Identifiant du code |
| `code` | `VARCHAR(50)` | `NOT NULL`, `UNIQUE` | Code saisi par le joueur (majuscules) |
| `discount_percent` | `NUMERIC(5,2)` | `NOT NULL`, `CHECK > 0 AND <= 100` | Pourcentage de remise |
| `winner_email` | `VARCHAR(150)` | `NOT NULL` | Seul cet e-mail peut utiliser le code |
| `is_used` | `BOOLEAN` | `NOT NULL`, défaut `FALSE` | Un code ne sert qu'une fois |

### `reservations` — réservations

| Champ | Type SQL | Contraintes | Description |
| --- | --- | --- | --- |
| `id` | `SERIAL` | `PRIMARY KEY` | Numéro de réservation |
| `client_id` | `INTEGER` | `NOT NULL`, FK → `clients(id)` `ON DELETE CASCADE` | Client qui réserve |
| `court_id` | `INTEGER` | `NOT NULL`, FK → `courts(id)` `ON DELETE RESTRICT` | Terrain réservé |
| `promo_id` | `INTEGER` | nullable, FK → `promo_codes(id)` `ON DELETE SET NULL` | Code promo appliqué |
| `booking_date` | `DATE` | `NOT NULL` | Jour du créneau |
| `start_time` | `TIME` | `NOT NULL` | Heure de début |
| `end_time` | `TIME` | `NOT NULL`, `CHECK (end_time > start_time)` | Heure de fin |
| `total_price` | `NUMERIC(10,2)` | `NOT NULL`, `CHECK >= 0` | Prix final après remise |
| `status` | `VARCHAR(20)` | `NOT NULL`, défaut `'Pending'`, `CHECK IN ('Pending','Confirmed','Cancelled','Completed')` | Statut |
| `created_at` | `TIMESTAMP` | `NOT NULL`, défaut `CURRENT_TIMESTAMP` | Date de création |

Index : `idx_reservations_court_date (court_id, booking_date)` accélère la recherche de
chevauchement ; `idx_reservations_client (client_id)` accélère l'historique d'un client
(utilisé par le score).

### `contact_messages` — messages du formulaire Contact

| Champ | Type SQL | Contraintes | Description |
| --- | --- | --- | --- |
| `id` | `SERIAL` | `PRIMARY KEY` | Identifiant du message |
| `name` | `VARCHAR(150)` | `NOT NULL` | Nom de l'expéditeur |
| `email` | `VARCHAR(150)` | `NOT NULL` | E-mail pour répondre (minuscules) |
| `subject` | `VARCHAR(200)` | `NOT NULL` | Objet |
| `message` | `TEXT` | `NOT NULL` | Texte (5 000 caractères au plus, contrôlé par l'API) |
| `created_at` | `TIMESTAMP` | `NOT NULL`, défaut `CURRENT_TIMESTAMP` | Date d'envoi |

Table indépendante : un message n'est pas lié à un client (on peut écrire sans avoir réservé).

### `products` — articles de la boutique (US-16)

| Champ | Type SQL | Contraintes | Description |
| --- | --- | --- | --- |
| `id` | `SERIAL` | `PRIMARY KEY` | Identifiant de l'article |
| `name` | `VARCHAR(120)` | `NOT NULL`, `UNIQUE` | Nom affiché (ex. « Tube de 3 balles Pro ») |
| `category` | `VARCHAR(20)` | `NOT NULL`, `CHECK IN ('Racket','Balls','Grip','Bag','Accessory')` | Rayon : raquettes, balles, grips, sacs, accessoires |
| `description` | `VARCHAR(500)` | `NOT NULL`, défaut `''` | Courte description |
| `price` | `NUMERIC(8,2)` | `NOT NULL`, `CHECK (price > 0)` | Prix de vente en TND |
| `stock` | `INTEGER` | `NOT NULL`, défaut `0`, `CHECK (stock >= 0)` | Quantité en magasin ; 0 = rupture |
| `is_active` | `BOOLEAN` | `NOT NULL`, défaut `TRUE` | `FALSE` = masqué du site public (l'article reste dans l'espace staff) |
| `image_url` | `VARCHAR(255)` | facultatif | Chemin d'une illustration (`/images/store/…svg`) ou adresse `http(s)://` |

Table indépendante : la boutique est un **catalogue** (pas de commande ni de paiement en ligne).
Le staff enregistre une vente ou une livraison avec `PATCH /api/products/{id}/stock` ; l'API
verrouille la ligne (`SELECT … FOR UPDATE`) et la contrainte `stock >= 0` empêche de vendre un
article absent, même si deux réceptionnistes cliquent en même temps.

### `admins` — comptes du personnel (US-09)

| Champ | Type SQL | Contraintes | Description |
| --- | --- | --- | --- |
| `id` | `SERIAL` | `PRIMARY KEY` | Identifiant du compte |
| `username` | `VARCHAR(50)` | `NOT NULL`, `UNIQUE` | Identifiant de connexion |
| `password_hash` | `VARCHAR(100)` | `NOT NULL` | Hachage **bcrypt** (60 caractères, sel inclus) ; jamais le mot de passe |
| `role` | `VARCHAR(20)` | `NOT NULL`, défaut `'Receptionist'`, `CHECK IN ('SuperAdmin','Receptionist')` | Droits du compte |
| `is_active` | `BOOLEAN` | `NOT NULL`, défaut `TRUE` | Un compte désactivé ne peut plus se connecter |
| `created_at` | `TIMESTAMP` | `NOT NULL`, défaut `CURRENT_TIMESTAMP` | Date de création |

`init.sql` **n'insère aucun compte** : le premier SuperAdmin est créé par l'API à son démarrage,
à partir de `ADMIN_USERNAME` / `ADMIN_PASSWORD` (fichier `.env`), si la table est vide.

### `admin_sessions` — connexions en cours

| Champ | Type SQL | Contraintes | Description |
| --- | --- | --- | --- |
| `id` | `SERIAL` | `PRIMARY KEY` | Identifiant de la session |
| `admin_id` | `INTEGER` | `NOT NULL`, FK → `admins(id)` `ON DELETE CASCADE` | Compte connecté |
| `token_hash` | `VARCHAR(64)` | `NOT NULL`, `UNIQUE` | Empreinte SHA-256 du jeton (le jeton lui-même n'est jamais stocké) |
| `expires_at` | `TIMESTAMP` | `NOT NULL` | Fin de validité (connexion + 8 h) |
| `created_at` | `TIMESTAMP` | `NOT NULL`, défaut `CURRENT_TIMESTAMP` | Date de connexion |

## 2. Relations

| Relation | Cardinalité | `ON DELETE` | Conséquence |
| --- | --- | --- | --- |
| `clients` → `reservations` | 1 — N | `CASCADE` | Supprimer un client supprime ses réservations (l'interface avertit avant). |
| `courts` → `reservations` | 1 — N | `RESTRICT` | Impossible de supprimer un terrain qui a des réservations (l'API répond 409). |
| `promo_codes` → `reservations` | 1 — N (optionnelle) | `SET NULL` | Supprimer un code garde la réservation et son prix ; `promo_id` devient `NULL`. |
| `admins` → `admin_sessions` | 1 — N | `CASCADE` | Supprimer un compte staff ferme toutes ses sessions. |

## 3. Diagramme entité-association

```mermaid
erDiagram
    CLIENTS ||--o{ RESERVATIONS : "effectue"
    COURTS ||--o{ RESERVATIONS : "concerne"
    PROMO_CODES |o--o{ RESERVATIONS : "s'applique à"
    ADMINS ||--o{ ADMIN_SESSIONS : "ouvre"

    CLIENTS {
        int id PK
        varchar first_name
        varchar last_name
        varchar email UK
        varchar phone
        timestamp created_at
    }
    COURTS {
        int id PK
        varchar name UK
        varchar surface_type
        numeric hourly_rate
        boolean is_active
        varchar image_url
    }
    PROMO_CODES {
        int id PK
        varchar code UK
        numeric discount_percent
        varchar winner_email
        boolean is_used
    }
    RESERVATIONS {
        int id PK
        int client_id FK
        int court_id FK
        int promo_id FK
        date booking_date
        time start_time
        time end_time
        numeric total_price
        varchar status
        timestamp created_at
    }
    ADMINS {
        int id PK
        varchar username UK
        varchar password_hash
        varchar role
        boolean is_active
        timestamp created_at
    }
    ADMIN_SESSIONS {
        int id PK
        int admin_id FK
        varchar token_hash UK
        timestamp expires_at
        timestamp created_at
    }
    CONTACT_MESSAGES {
        int id PK
        varchar name
        varchar email
        varchar subject
        text message
        timestamp created_at
    }
    PRODUCTS {
        int id PK
        varchar name UK
        varchar category
        varchar description
        numeric price
        int stock
        boolean is_active
        varchar image_url
    }
```

## 4. Données de test

7 terrains, 8 clients, 4 codes promo, 13 réservations, 2 messages de contact et 13 articles de
boutique (aucun compte staff). Parmi les articles, le « Pack de 4 tubes de balles » est en rupture
(stock 0) et deux sont en stock bas (≤ 3), pour montrer les alertes de l'espace staff. Les dates sont **relatives à
`CURRENT_DATE`** : la démo a toujours des réservations « aujourd'hui », quel que soit le jour
de la soutenance. Les réservations en attente #13, #2 et #12 donnent trois niveaux de score
différents (HAUTE, MOYENNE, BASSE), voir [algorithme_scoring.md](algorithme_scoring.md).

## 5. Commandes de validation

```bash
cp .env.example .env            # puis choisir un DB_PASSWORD
docker compose up -d postgres
docker compose ps               # padelpro_db doit être "healthy"

# Charger les variables du .env dans le shell (bash) pour la commande suivante
set -a; . ./.env; set +a

docker compose exec postgres psql -U "$DB_USER" -d "$DB_NAME" -c \
  "SELECT r.id, c.first_name || ' ' || c.last_name AS client, co.name AS court, r.booking_date, r.start_time, r.end_time, r.total_price, r.status
   FROM reservations r JOIN clients c ON c.id = r.client_id JOIN courts co ON co.id = r.court_id ORDER BY r.booking_date, r.start_time;"
# → 13 lignes

docker compose down -v && docker compose up -d postgres   # test de reproductibilité
```

> `init.sql` ne s'exécute que sur un volume **vide**. Après une modification du script, il faut
> supprimer le volume (`docker compose down -v`) pour le rejouer.
