# API REST — PadelPro

- URL de base : `http://localhost:8080` · documentation interactive (Swagger) : `http://localhost:8080/docs`.
- Toutes les routes commencent par `/api`. Noms au pluriel, **pas de verbe dans les URL** :
  un changement de statut passe par `PATCH /api/reservations/{id}/status`.
- Format : JSON en entrée et en sortie. Dates `AAAA-MM-JJ`, heures `HH:MM` (`HH:MM:SS` accepté).
- Les montants sont calculés en `Decimal` côté serveur et renvoyés comme des nombres JSON
  arrondis au centime (`80.0`, `120.0`).
- Erreurs : `{"detail": "message en français"}`.

> Les exemples ci-dessous ont été obtenus en appelant réellement l'API lancée avec
> `docker compose up --build`, le 16/12/2026, sur les données de départ de `init.sql`
> (dont les dates sont relatives à la date du jour).

## Codes de statut

| Code | Signification | Exemples |
| --- | --- | --- |
| 200 | OK | Lecture, modification |
| 201 | Créé (l'objet créé est renvoyé avec son `id`) | `POST` |
| 204 | Supprimé, pas de contenu | `DELETE` |
| 400 | Règle métier non respectée | Fin avant début (R1), code promo invalide (R5/R11), terrain inactif (R10), date passée (R12) |
| 404 | Ressource introuvable | Terrain, client, réservation ou code inconnu |
| 409 | Conflit | Créneau déjà réservé (R2), transition de statut impossible (R8), terrain avec réservations (R13), doublon (R14) |
| 422 | Données invalides (validation Pydantic automatique) | E-mail mal formé, champ manquant |
| 503 | Service de scoring indisponible | `GET /api/reservations/{id}/score` quand `ai-service` est arrêté |

## Santé

### `GET /api/health`
Exécute `SELECT 1` sur la base.
```json
200 {"status": "ok", "database": "ok"}
```
Si la base ne répond pas : `503 {"status": "error", "database": "unreachable"}`.

## Terrains — `/api/courts`

Objet `Court` : `{id, name, surface_type: "Indoor"|"Outdoor"|"Panoramic", hourly_rate, is_active, image_url}`.

| Méthode | Chemin | Corps / paramètres | Succès | Erreurs |
| --- | --- | --- | --- | --- |
| GET | `/api/courts` | `?active=true` (facultatif) | 200 `Court[]` triés par id | — |
| GET | `/api/courts/{id}` | — | 200 `Court` | 404 |
| POST | `/api/courts` | `{name, surface_type, hourly_rate, is_active, image_url}` | 201 `Court` | 409 nom déjà pris, 422 |
| PUT | `/api/courts/{id}` | tous les champs | 200 `Court` | 404, 409, 422 |
| DELETE | `/api/courts/{id}` | — | 204 | 404, 409 si le terrain a des réservations |

```http
GET /api/courts/1
→ 200 {"id":1,"name":"Court Alpha","surface_type":"Indoor","hourly_rate":80.0,"is_active":true,"image_url":null}

GET /api/courts/99
→ 404 {"detail":"Terrain #99 introuvable."}

POST /api/courts
{"name":"Court Hotel","surface_type":"Outdoor","hourly_rate":70,"is_active":true,"image_url":null}
→ 201 {"id":8,"name":"Court Hotel","surface_type":"Outdoor","hourly_rate":70.0,"is_active":true,"image_url":null}

POST /api/courts   (nom existant)
{"name":"Court Alpha","surface_type":"Indoor","hourly_rate":80,"is_active":true,"image_url":null}
→ 409 {"detail":"Un terrain nommé « Court Alpha » existe déjà."}

PUT /api/courts/8
{"name":"Court Hotel","surface_type":"Outdoor","hourly_rate":75,"is_active":false,"image_url":null}
→ 200 {"id":8,"name":"Court Hotel","surface_type":"Outdoor","hourly_rate":75.0,"is_active":false,"image_url":null}

DELETE /api/courts/1   (le terrain a des réservations — clé étrangère RESTRICT)
→ 409 {"detail":"Ce terrain a des réservations : impossible de le supprimer. Désactivez-le plutôt."}

DELETE /api/courts/8
→ 204
```

## Clients — `/api/clients`

Objet `Client` : `{id, first_name, last_name, email, phone, created_at}`. L'e-mail est stocké en minuscules.

| Méthode | Chemin | Corps / paramètres | Succès | Erreurs |
| --- | --- | --- | --- | --- |
| GET | `/api/clients` | `?q=` recherche dans prénom, nom, e-mail, téléphone | 200 `Client[]` (plus récents d'abord) | — |
| GET | `/api/clients/{id}` | — | 200 `Client` | 404 |
| POST | `/api/clients` | `{first_name, last_name, email, phone}` | 201 `Client` | 409 e-mail déjà utilisé, 422 |
| PUT | `/api/clients/{id}` | mêmes champs | 200 `Client` | 404, 409, 422 |
| DELETE | `/api/clients/{id}` | — | 204 (ses réservations sont supprimées aussi — CASCADE) | 404 |

```http
GET /api/clients?q=ahmed
→ 200 [{"id":1,"first_name":"Ahmed","last_name":"BEN ALI","email":"ahmed.benali@email.com","phone":"+216 55 111 222","created_at":"2026-12-16T18:40:30.152520"}]

POST /api/clients
{"first_name":"Sami","last_name":"Jaziri","email":"Sami.Jaziri@email.com","phone":"+216 22 333 444"}
→ 201 {"id":9,"first_name":"Sami","last_name":"Jaziri","email":"sami.jaziri@email.com","phone":"+216 22 333 444","created_at":"2026-12-16T18:41:23.837537"}

POST /api/clients   (e-mail existant)
{"first_name":"X","last_name":"Y","email":"fatma.trabelsi@email.com","phone":""}
→ 409 {"detail":"Un client avec l'e-mail fatma.trabelsi@email.com existe déjà."}

PUT /api/clients/9
{"first_name":"Sami","last_name":"JAZIRI","email":"sami.jaziri@email.com","phone":"+216 22 333 555"}
→ 200 {"id":9,"first_name":"Sami","last_name":"JAZIRI","email":"sami.jaziri@email.com","phone":"+216 22 333 555","created_at":"2026-12-16T18:41:23.837537"}

DELETE /api/clients/9
→ 204
```

## Réservations — `/api/reservations`

Objet `ReservationDetail` :
```json
{
  "id": 13,
  "client": {"id": 1, "first_name": "Ahmed", "last_name": "BEN ALI", "email": "ahmed.benali@email.com"},
  "court": {"id": 2, "name": "Court Bravo", "surface_type": "Indoor", "hourly_rate": 80.0},
  "promo_code": null,
  "booking_date": "2026-12-17",
  "start_time": "18:00",
  "end_time": "20:00",
  "duration_hours": 2.0,
  "total_price": 160.0,
  "status": "Pending",
  "created_at": "2026-12-16T18:40:30.156815"
}
```
Le client et le terrain sont chargés dans la même requête SQL (jointure, pas de requêtes N+1).

| Méthode | Chemin | Corps / paramètres | Succès | Erreurs |
| --- | --- | --- | --- | --- |
| GET | `/api/reservations` | `?status=&court_id=&date=&q=` (q : nom ou e-mail du client) | 200 `ReservationDetail[]` triées par date décroissante puis heure | — |
| GET | `/api/reservations/{id}` | — | 200 | 404 |
| POST | `/api/reservations` | `{client_id, court_id, booking_date, start_time, end_time, promo_code?, status?}` | 201 | 400, 404 client/terrain, 409 chevauchement |
| PUT | `/api/reservations/{id}` | `{court_id, booking_date, start_time, end_time, status}` | 200 (prix recalculé) | 400, 404, 409 |
| PATCH | `/api/reservations/{id}/status` | `{"status": "Confirmed" \| "Cancelled" \| "Completed"}` | 200 | 404, 409 transition impossible |
| DELETE | `/api/reservations/{id}` | — | 204 | 404 |
| GET | `/api/reservations/{id}/score` | — | 200 `ScoreResult` | 404, 503 |

Choix de conception :

- **Création par le staff** (`POST /api/reservations`) : `status` vaut `Pending` par défaut et ne
  peut être que `Pending` ou `Confirmed` (une réservation ne peut pas naître annulée ou terminée).
- **Modification** (`PUT`) : le prix est recalculé avec le nouveau créneau en **gardant le
  pourcentage du code promo** déjà appliqué ; le contrôle de chevauchement exclut la réservation
  elle-même. Un changement de statut via `PUT` respecte les mêmes transitions que le `PATCH`.
- **Transitions (R8)** : `Pending → Confirmed`, `Pending | Confirmed → Cancelled`,
  `Confirmed → Completed`. `Cancelled` et `Completed` sont définitifs. Annuler une réservation qui
  utilisait un code promo **rend le code à nouveau disponible**.

```http
GET /api/reservations?status=Pending
→ 200 [{"id":12,"client":{"id":7,"first_name":"Karim","last_name":"OUESLATI",...},"court":{"id":5,"name":"Court Echo",...},
        "booking_date":"2026-12-19","start_time":"19:00","end_time":"21:00","duration_hours":2.0,"total_price":240.0,"status":"Pending",...}, ...]

POST /api/reservations
{"client_id":2,"court_id":3,"booking_date":"2026-12-18","start_time":"09:00","end_time":"10:30","status":"Confirmed"}
→ 201 {"id":15,"client":{"id":2,"first_name":"Fatma","last_name":"TRABELSI","email":"fatma.trabelsi@email.com"},
       "court":{"id":3,"name":"Court Charlie","surface_type":"Outdoor","hourly_rate":60.0},"promo_code":null,
       "booking_date":"2026-12-18","start_time":"09:00","end_time":"10:30","duration_hours":1.5,"total_price":90.0,
       "status":"Confirmed","created_at":"2026-12-16T18:41:24.728769"}

PUT /api/reservations/15   (1 h 30 → 2 h : 2 × 60 = 120)
{"court_id":3,"booking_date":"2026-12-18","start_time":"09:00","end_time":"11:00","status":"Confirmed"}
→ 200 {..., "start_time":"09:00","end_time":"11:00","duration_hours":2.0,"total_price":120.0,"status":"Confirmed", ...}

PATCH /api/reservations/14/status   {"status":"Confirmed"}   → 200 {..., "status":"Confirmed", ...}
PATCH /api/reservations/14/status   {"status":"Cancelled"}   → 200 {..., "status":"Cancelled", ...}   (PADEL25 redevient disponible)
PATCH /api/reservations/14/status   {"status":"Confirmed"}
→ 409 {"detail":"Transition impossible : une réservation annulée ne peut pas devenir confirmée."}

DELETE /api/reservations/15
→ 204
```

### `GET /api/reservations/{id}/score` — score de priorité

Le backend calcule l'historique du client (réservations terminées, annulations), le nombre de
jours avant le créneau et sa durée, puis appelle `POST {AI_SERVICE_URL}/calculer-score`
(délai maximum 3 s).

```http
GET /api/reservations/13/score
→ 200 {"reservation_id":13,"score_priorite":80,"niveau":"HAUTE",
       "recommandation":"Confirmer immédiatement : client fiable et créneau proche.",
       "details_calcul":{"score_base":50,"bonus_fidelite":10,"penalite_annulations":0,
                         "bonus_urgence":15,"bonus_duree":5,"score_brut":80}}

GET /api/reservations/13/score   (conteneur ai-service arrêté)
→ 503 {"detail":"Service de scoring indisponible"}
```

## Réservation publique — `POST /api/bookings`

Utilisée par le formulaire public. Le client est retrouvé par son e-mail ou créé
(prénom « Ahmed », nom « BEN ALI », R9). La réservation est créée avec le statut `Pending`.

Corps : `{first_name, last_name, email, phone?, court_id, booking_date, start_time, end_time, promo_code?}`

Réponse 201 : `{reservation: ReservationDetail, duration_hours, base_price, discount_percent, discount_amount, total_price, message}`.

```http
POST /api/bookings
{"first_name":"Ahmed","last_name":"Ben Ali","email":"ahmed.benali@email.com","phone":"",
 "court_id":1,"booking_date":"2026-12-18","start_time":"18:00","end_time":"20:00","promo_code":"PADEL25"}
→ 201 {"reservation":{"id":14, ..., "promo_code":"PADEL25","total_price":120.0,"status":"Pending", ...},
       "duration_hours":2.0,"base_price":160.0,"discount_percent":25.0,"discount_amount":40.0,"total_price":120.0,
       "message":"Réservation #14 enregistrée : 2.0 h × 80.00 TND/h − 25 % = 120.00 TND"}

POST /api/bookings   (même terrain, 19:00–21:00 : chevauche 18:00–20:00)
→ 409 {"detail":"Créneau déjà réservé : ce terrain est occupé de 18:00 à 20:00 ce jour-là."}

POST /api/bookings   (fin avant début)
→ 400 {"detail":"L'heure de fin doit être après l'heure de début."}

POST /api/bookings   (Fatma utilise VIP30, qui appartient à un autre client)
→ 400 {"detail":"Le code promo VIP30 n'est pas associé à l'adresse fatma.trabelsi@email.com."}

POST /api/bookings   (e-mail « pas-un-email »)
→ 422 {"detail":[{"type":"value_error","loc":["body","email"],
                  "msg":"value is not a valid email address: An email address must have an @-sign.", ...}]}
```

### Choix R11 : un code promo invalide refuse la réservation

Dans l'application d'origine, un code promo inconnu, déjà utilisé ou appartenant à un autre
client déclenchait seulement un avertissement, et le client payait **silencieusement le plein
tarif**. PadelPro **refuse la réservation avec une erreur 400** et un message clair :

| Cas | Message |
| --- | --- |
| Code inconnu | `Le code promo XXX n'existe pas.` |
| Code déjà utilisé | `Le code promo XXX a déjà été utilisé.` |
| Code d'un autre client | `Le code promo XXX n'est pas associé à l'adresse ….` |

Raison : le joueur sait tout de suite que sa remise n'est pas appliquée et peut corriger ou
retirer le code, au lieu de découvrir un prix plus élevé que prévu. Le code n'est marqué
« utilisé » que si la réservation est réellement enregistrée (même transaction, R7).

## Codes promo — `/api/promo-codes`

Objet `PromoCode` : `{id, code, discount_percent, winner_email, is_used}`. Le code est mis en majuscules.

| Méthode | Chemin | Corps / paramètres | Succès | Erreurs |
| --- | --- | --- | --- | --- |
| GET | `/api/promo-codes` | `?status=available\|used&q=` | 200 `PromoCode[]` | — |
| POST | `/api/promo-codes` | `{code, discount_percent (0 < x ≤ 100), winner_email}` | 201 | 409 code existant, 422 |
| PATCH | `/api/promo-codes/{id}` | `{"is_used": true \| false}` | 200 | 404 |
| DELETE | `/api/promo-codes/{id}` | — | 204 (les réservations gardent leur prix, `promo_id` devient NULL) | 404 |

```http
GET /api/promo-codes?status=available
→ 200 [{"id":4,"code":"VIP30","discount_percent":30.0,"winner_email":"amira.bouazizi@email.com","is_used":false}, ...]

POST /api/promo-codes
{"code":"summer10","discount_percent":10,"winner_email":"salma.khelifi@email.com"}
→ 201 {"id":5,"code":"SUMMER10","discount_percent":10.0,"winner_email":"salma.khelifi@email.com","is_used":false}

PATCH /api/promo-codes/5   {"is_used":true}
→ 200 {"id":5,"code":"SUMMER10","discount_percent":10.0,"winner_email":"salma.khelifi@email.com","is_used":true}

DELETE /api/promo-codes/5
→ 204
```

## Statistiques — `GET /api/stats/dashboard`

Le chiffre d'affaires ne compte que les réservations `Confirmed` et `Completed`.
Le mois va du 1er du mois jusqu'à aujourd'hui.

```http
GET /api/stats/dashboard
→ 200 {"total_today":4,"confirmed_today":2,"pending_today":2,"revenue_today":280.0,"revenue_month":800.0,
       "total_clients":8,"active_courts":7,
       "last_7_days":[{"date":"2026-12-10","count":0},{"date":"2026-12-11","count":0},{"date":"2026-12-12","count":0},
                      {"date":"2026-12-13","count":0},{"date":"2026-12-14","count":1},{"date":"2026-12-15","count":2},
                      {"date":"2026-12-16","count":4}]}
```

## Service de scoring — `http://localhost:8000`

Micro-service séparé, appelé uniquement par le backend (le frontend ne l'appelle jamais).
Contrat et formule : [algorithme_scoring.md](algorithme_scoring.md).

| Méthode | Chemin | Corps | Réponse |
| --- | --- | --- | --- |
| GET | `/` | — | `{"status":"ok","service":"PadelPro scoring","version":"1.0.0"}` |
| POST | `/calculer-score` | `{reservation_id, reservations_terminees, annulations, jours_avant_reservation, duree_heures}` | `{reservation_id, score_priorite, niveau, recommandation, details_calcul}` |
