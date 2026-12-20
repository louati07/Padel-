# Canevas de la soutenance — PadelPro

Durée cible : **9 min 30 s**, temps de parole partagé à égalité. 8 diapositives.
La démo (diapositive 6) dure 3 minutes et se fait sur l'application lancée avec
`docker compose up --build`.

## Diapositives

### 1. Titre, équipe, stack
- PadelPro — réservation de terrains de padel avec score de priorité de confirmation.
- Équipe : [Membre 1] … [Membre 4] et leurs rôles.
- Stack : PostgreSQL 16 · FastAPI (Python 3.12) · React 18 + Vite + TypeScript · Docker compose.

### 2. Problème et public cible
- Les clubs gèrent les réservations par téléphone, WhatsApp ou cahier :
  doubles réservations, annulations de dernière minute, codes promo non suivis.
- Public : les joueurs (réservent en ligne) et la réception / le gérant du club (confirment,
  gèrent terrains, clients et codes promo).

### 3. MVP et MoSCoW
- MUST : liste des terrains, réservation publique, gestion des réservations, CRUD terrains et
  clients, score de priorité.
- SHOULD : codes promo, tableau de bord, messages d'erreur clairs.
- COULD (réalisées après les MUST/SHOULD) : connexion staff avec rôles, images des terrains, page Contact,
  design du site d'origine. WON'T : paiement en ligne, envoi d'e-mails, application mobile.

### 4. Architecture 3-tiers et modèle de données
- Schéma : navigateur → React → FastAPI → PostgreSQL, et FastAPI → service de scoring.
- Couches du backend : routers → services → repositories → models.
- 4 tables : `courts`, `clients`, `promo_codes`, `reservations` (clés étrangères, CHECK, UNIQUE).

### 5. Score de priorité : formule et coefficients
- `score = clamp(50 + fidélité − annulations + urgence + durée, 0, 100)`.
- Fidélité +5 par réservation terminée (max +25) ; annulation −10 (max −30) ;
  urgence +15 / +10 / +5 selon ≤ 1 / ≤ 3 / ≤ 7 jours ; +5 si ≥ 2 h.
- Niveaux : ≥ 75 HAUTE · 50–74 MOYENNE · < 50 BASSE, avec une recommandation.
- Pas de boîte noire : chaque terme est renvoyé dans `details_calcul`.

### 6. Démo live (3 minutes) — voir le script ci-dessous

### 7. Tests et Git
- Capture de la barre verte : tests du service de scoring + tests du backend (sans base de données).
- Motif AAA (Arrange / Act / Assert), Mocks des repositories, `TestClient` pour les routes.
- Une branche et une Pull Request par séance, relue par un autre membre ; CI GitHub Actions.

### 8. Bilan, difficultés, perspectives
- Difficultés : passage de Django à FastAPI, CORS entre ports, argent en `Decimal`,
  réseau Docker (nom de service au lieu de localhost).
- Perspectives : limiter les essais de connexion, paiement en ligne, notifications par e-mail / SMS.

## Script de la démo (3 minutes)

Préparation : `docker compose down -v && docker compose up --build` juste avant (données de départ),
onglets ouverts sur http://localhost:4200/admin/reservations et http://localhost:4200/booking.
Se connecter à l'espace staff avec `ADMIN_USERNAME` / `ADMIN_PASSWORD` du `.env` **avant** la démo
(ne jamais afficher le fichier `.env` à l'écran).

| Temps | Action | Ce qu'on dit |
| --- | --- | --- |
| 0:00 | Ouvrir **Réservations** (espace staff) | « Voici les réservations de la base. En attente, chaque ligne a un badge de priorité calculé par le micro-service. » |
| 0:20 | Montrer les badges #13 **HAUTE · 80**, #2 **MOYENNE · 70**, #12 **BASSE · 45**, cliquer l'icône œil (« Détail ») sur #13 | « Ahmed a 2 réservations terminées (+10), c'est demain (+15), 2 h (+5) : 80. Karim a 2 annulations (−20) : 45, il faut l'appeler. » |
| 1:00 | Aller sur **Réserver** : Ahmed / Ben Ali / ahmed.benali@email.com, Court Alpha, demain + 1 jour, 18:00–20:00, code `PADEL25` | « Le prix estimé s'affiche en direct : 2 h × 80 = 160 TND. » |
| 1:30 | Cliquer **Réserver** | « 201 Created : la remise de 25 % est appliquée côté serveur, 120 TND, et le code est maintenant marqué utilisé. » |
| 1:50 | Retourner sur **Réservations** | « La nouvelle ligne apparaît avec son prix remisé et son badge. » |
| 2:10 | Refaire la même réservation (même terrain, même créneau) | « Le backend détecte le chevauchement : 409, créneau déjà réservé, les champs passent en rouge. » |
| 2:35 | Cliquer l'icône verte ✓ (**Confirmer**) sur une réservation en attente | « PATCH du statut : la ligne passe en Confirmée sans recharger la page. » |
| 2:50 | (Bonus) Ouvrir http://localhost:8080/docs | « Toutes les routes sont documentées dans Swagger. » |

Plan B si le réseau ou Docker pose problème : montrer les captures de `docs/screenshots/`.

## Questions probables du jury

| Question | Réponse courte |
| --- | --- |
| Pourquoi FastAPI et pas Django ? | FastAPI est dans la liste autorisée, plus léger, génère Swagger automatiquement et valide les données avec Pydantic. Django impose son ORM et ses templates ; ici on voulait une API REST séparée du frontend. |
| Pourquoi `init.sql` plutôt que `create_all` ? | Le schéma est versionné et lisible par tous, avec ses contraintes et ses données de départ ; PostgreSQL l'exécute au premier démarrage du volume. L'ORM ne fait que lire ce schéma. |
| Qu'est-ce que CORS et comment l'avez-vous réglé ? | Le navigateur bloque les réponses venant d'une autre origine (autre port). Le backend autorise explicitement les origines de `CORS_ORIGINS` avec le `CORSMiddleware`. |
| Différence entre entité et DTO ? | L'entité (modèle SQLAlchemy) représente une ligne de table ; le DTO (schéma Pydantic) est ce qu'on expose en JSON. On ne renvoie jamais l'entité directement : on contrôle le format et on cache ce qui est interne. |
| Comment marche la détection de chevauchement ? | On récupère les réservations du même terrain le même jour, hors annulées ; deux créneaux se chevauchent si `début_autre < fin_nouveau` ET `fin_autre > début_nouveau`. Des créneaux qui se touchent (10–12 puis 12–14) sont autorisés. |
| Pourquoi `Decimal` pour l'argent ? | `float` est binaire : 0,1 + 0,2 ≠ 0,3. `Decimal` calcule en base 10 et on arrondit au centime avec `ROUND_HALF_UP`. |
| Que se passe-t-il si le service de scoring est arrêté ? | Le backend attrape l'erreur réseau et répond 503 ; le badge affiche « Scoring indisponible » et tout le reste de l'application fonctionne. |
| Qu'est-ce qu'un Mock ? | Un faux objet qui remplace une dépendance (ici les repositories) : on choisit ce qu'il renvoie et on vérifie comment il a été appelé, sans base de données. |
| À quoi servent `depends_on` et le healthcheck ? | Le healthcheck teste régulièrement que PostgreSQL accepte les connexions (`pg_isready`) ; `depends_on: condition: service_healthy` fait attendre le backend jusque-là. |
| Comment sont stockés les mots de passe du staff ? | Jamais en clair : seulement un hachage **bcrypt** (salé et lent exprès). À la connexion, on compare avec `bcrypt.checkpw`. Le premier compte est créé au démarrage depuis le `.env`, donc aucun mot de passe n'est dans Git. |
| Cacher un bouton suffit-il pour protéger une action ? | Non : le frontend cache les boutons pour le confort, mais c'est l'API qui contrôle. Chaque route staff vérifie le jeton (401) et le rôle (403), même appelée sans l'interface. |
| Comment avez-vous choisi les coefficients ? | 50 = client neutre ; une annulation coûte un créneau au club, elle pèse donc le double d'une réservation terminée ; l'urgence compte car un créneau proche non confirmé est perdu ; les plafonds évitent qu'un seul critère écrase les autres. |
| Comment empêchez-vous de vendre un article qui n'est plus en stock ? | Trois protections : l'API refuse si le stock deviendrait négatif (409) ; elle lit l'article avec `SELECT … FOR UPDATE`, donc deux ventes simultanées passent l'une après l'autre ; et la contrainte `CHECK (stock >= 0)` de la table bloque en dernier recours. |
| Pourquoi des icônes plutôt que des boutons texte dans les tableaux ? | Cinq boutons texte par ligne débordaient du tableau. Les icônes gardent la ligne lisible, mais chacune a une infobulle, un libellé pour les lecteurs d'écran, une couleur qui a toujours le même sens et une légende ; les actions risquées demandent une confirmation. |
