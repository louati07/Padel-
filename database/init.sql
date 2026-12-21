-- ==============================================================================
-- PadelPro — schéma PostgreSQL 16 + données de test
-- Exécuté automatiquement au premier démarrage du conteneur (volume vide).
-- Pour le rejouer : docker compose down -v && docker compose up -d postgres
-- ==============================================================================

-- Terrains de padel proposés par le club.
CREATE TABLE IF NOT EXISTS courts (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(100)  NOT NULL UNIQUE,
    surface_type  VARCHAR(20)   NOT NULL DEFAULT 'Indoor'
                  CHECK (surface_type IN ('Indoor', 'Outdoor', 'Panoramic')),
    hourly_rate   NUMERIC(8,2)  NOT NULL CHECK (hourly_rate > 0),
    is_active     BOOLEAN       NOT NULL DEFAULT TRUE,
    image_url     VARCHAR(255)
);

-- Joueurs ; l'e-mail identifie le client lors d'une réservation publique.
CREATE TABLE IF NOT EXISTS clients (
    id          SERIAL PRIMARY KEY,
    first_name  VARCHAR(100) NOT NULL,
    last_name   VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    phone       VARCHAR(30)  NOT NULL DEFAULT '',
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Codes promo gagnés (ex. tournoi) : utilisables une seule fois, par le gagnant uniquement.
CREATE TABLE IF NOT EXISTS promo_codes (
    id                SERIAL PRIMARY KEY,
    code              VARCHAR(50)  NOT NULL UNIQUE,
    discount_percent  NUMERIC(5,2) NOT NULL CHECK (discount_percent > 0 AND discount_percent <= 100),
    winner_email      VARCHAR(150) NOT NULL,
    is_used           BOOLEAN      NOT NULL DEFAULT FALSE
);

-- Réservations : un client, un terrain, un créneau, éventuellement un code promo.
--   client supprimé  -> ses réservations sont supprimées (CASCADE)
--   terrain supprimé -> refusé s'il a des réservations (RESTRICT)
--   promo supprimée  -> la réservation garde son prix, promo_id passe à NULL (SET NULL)
CREATE TABLE IF NOT EXISTS reservations (
    id            SERIAL PRIMARY KEY,
    client_id     INTEGER       NOT NULL REFERENCES clients(id)     ON DELETE CASCADE,
    court_id      INTEGER       NOT NULL REFERENCES courts(id)      ON DELETE RESTRICT,
    promo_id      INTEGER                REFERENCES promo_codes(id) ON DELETE SET NULL,
    booking_date  DATE          NOT NULL,
    start_time    TIME          NOT NULL,
    end_time      TIME          NOT NULL,
    total_price   NUMERIC(10,2) NOT NULL CHECK (total_price >= 0),
    status        VARCHAR(20)   NOT NULL DEFAULT 'Pending'
                  CHECK (status IN ('Pending', 'Confirmed', 'Cancelled', 'Completed')),
    created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (end_time > start_time)
);

-- Messages envoyés depuis le formulaire « Contact » du site, lus par le staff.
CREATE TABLE IF NOT EXISTS contact_messages (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    email       VARCHAR(150) NOT NULL,
    subject     VARCHAR(200) NOT NULL,
    message     TEXT         NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Articles de la boutique du club (US-16) : affichés sur le site, vendus à l'accueil.
-- Le stock ne peut pas devenir négatif ; image_url vide = illustration de la catégorie.
CREATE TABLE IF NOT EXISTS products (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(120)  NOT NULL UNIQUE,
    category     VARCHAR(20)   NOT NULL
                 CHECK (category IN ('Racket', 'Balls', 'Grip', 'Bag', 'Accessory')),
    description  VARCHAR(500)  NOT NULL DEFAULT '',
    price        NUMERIC(8,2)  NOT NULL CHECK (price > 0),
    stock        INTEGER       NOT NULL DEFAULT 0 CHECK (stock >= 0),
    is_active    BOOLEAN       NOT NULL DEFAULT TRUE,
    image_url    VARCHAR(255)
);

-- Comptes du personnel (US-09). AUCUNE ligne n'est insérée ici : au démarrage, l'API crée
-- le premier SuperAdmin à partir de ADMIN_USERNAME / ADMIN_PASSWORD (.env), avec un hachage
-- bcrypt calculé à ce moment-là. Aucun mot de passe, même haché, n'est donc dans ce fichier.
CREATE TABLE IF NOT EXISTS admins (
    id             SERIAL PRIMARY KEY,
    username       VARCHAR(50)  NOT NULL UNIQUE,
    password_hash  VARCHAR(100) NOT NULL,
    role           VARCHAR(20)  NOT NULL DEFAULT 'Receptionist'
                   CHECK (role IN ('SuperAdmin', 'Receptionist')),
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Connexions staff : on garde l'empreinte SHA-256 du jeton (jamais le jeton lui-même).
-- Compte supprimé -> ses sessions sont supprimées (CASCADE).
CREATE TABLE IF NOT EXISTS admin_sessions (
    id          SERIAL PRIMARY KEY,
    admin_id    INTEGER     NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    token_hash  VARCHAR(64) NOT NULL UNIQUE,
    expires_at  TIMESTAMP   NOT NULL,
    created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Index utilisés par la détection de chevauchement (terrain + date) et l'historique client.
CREATE INDEX IF NOT EXISTS idx_reservations_court_date ON reservations (court_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_reservations_client     ON reservations (client_id);

-- ============================== Données de test ===============================

INSERT INTO courts (name, surface_type, hourly_rate) VALUES
('Court Alpha',   'Indoor',     80.00),
('Court Bravo',   'Indoor',     80.00),
('Court Charlie', 'Outdoor',    60.00),
('Court Delta',   'Outdoor',    60.00),
('Court Echo',    'Panoramic', 120.00),
('Court Foxtrot', 'Panoramic', 120.00),
('Court Golf',    'Indoor',     90.00);

INSERT INTO clients (first_name, last_name, email, phone) VALUES
('Ahmed',   'BEN ALI',  'ahmed.benali@email.com',     '+216 55 111 222'),
('Fatma',   'TRABELSI', 'fatma.trabelsi@email.com',   '+216 55 333 444'),
('Mohamed', 'GHARBI',   'mohamed.gharbi@email.com',   '+216 55 555 666'),
('Amira',   'BOUAZIZI', 'amira.bouazizi@email.com',   '+216 55 777 888'),
('Youssef', 'HAMMAMI',  'youssef.hammami@email.com',  '+216 55 999 000'),
('Nour',    'JEBALI',   'nour.jebali@email.com',      '+216 56 111 222'),
('Karim',   'OUESLATI', 'karim.oueslati@email.com',   '+216 56 333 444'),
('Salma',   'KHELIFI',  'salma.khelifi@email.com',    '+216 56 555 666');

INSERT INTO promo_codes (code, discount_percent, winner_email) VALUES
('PADEL25',  25.00, 'ahmed.benali@email.com'),
('WINNER50', 50.00, 'fatma.trabelsi@email.com'),
('FIRST15',  15.00, 'mohamed.gharbi@email.com'),
('VIP30',    30.00, 'amira.bouazizi@email.com');

-- total_price = durée (h) × tarif horaire (aucune promo utilisée dans le seed)
-- Dates relatives à CURRENT_DATE : la démo a toujours des réservations « aujourd'hui ».
INSERT INTO reservations (client_id, court_id, booking_date, start_time, end_time, total_price, status) VALUES
(1, 1, CURRENT_DATE,      '09:00', '11:00', 160.00, 'Confirmed'),
(2, 2, CURRENT_DATE,      '10:00', '12:00', 160.00, 'Pending'),
(3, 3, CURRENT_DATE,      '14:00', '16:00', 120.00, 'Confirmed'),
(4, 5, CURRENT_DATE,      '16:00', '18:00', 240.00, 'Pending'),
(5, 1, CURRENT_DATE - 1,  '09:00', '11:00', 160.00, 'Completed'),
(6, 4, CURRENT_DATE - 1,  '11:00', '13:00', 120.00, 'Completed'),
(7, 6, CURRENT_DATE - 2,  '15:00', '17:00', 240.00, 'Cancelled'),
(8, 7, CURRENT_DATE + 1,  '10:00', '12:00', 180.00, 'Confirmed'),
(1, 2, CURRENT_DATE - 7,  '18:00', '19:30', 120.00, 'Completed'),
(1, 3, CURRENT_DATE - 14, '18:00', '20:00', 120.00, 'Completed'),
(7, 1, CURRENT_DATE - 10, '20:00', '21:00',  80.00, 'Cancelled'),
(7, 5, CURRENT_DATE + 3,  '19:00', '21:00', 240.00, 'Pending'),
(1, 2, CURRENT_DATE + 1,  '18:00', '20:00', 160.00, 'Pending');

-- Les 3 dernières réservations « Pending » (#2, #12, #13) donnent trois niveaux de score
-- différents pour la démo : #13 HAUTE (80), #2 MOYENNE (70), #12 BASSE (45).

-- Deux messages de contact pour la démo de l'espace staff.
INSERT INTO contact_messages (name, email, subject, message, created_at) VALUES
('Salma Kefi',   'salma.kefi@email.com',   'Cours pour débutants',  'Bonjour, proposez-vous des cours collectifs pour adultes débutants le samedi matin ?', CURRENT_TIMESTAMP - INTERVAL '1 day'),
('Youssef Amri', 'youssef.amri@email.com', 'Tournoi d''entreprise', 'Nous aimerions organiser un tournoi interne pour 16 personnes. Quelles sont vos disponibilités en janvier ?', CURRENT_TIMESTAMP - INTERVAL '3 hours');

-- Articles de la boutique : un article en rupture (stock 0) et deux en stock bas pour la démo.
-- Noms génériques (aucune marque réelle) ; les illustrations sont dans frontend/public/images/store/.
INSERT INTO products (name, category, description, price, stock, image_url) VALUES
('Raquette Control Pro',          'Racket',    'Forme ronde, mousse EVA souple : un maximum de contrôle pour les joueurs réguliers.', 690.00, 4, '/images/store/racket-silver.webp'),
('Raquette Power Carbon',         'Racket',    'Forme diamant et cadre en carbone : la puissance pour les smashs.', 890.00, 2, '/images/store/racket-gold.webp'),
('Raquette Débutant Light',       'Racket',    'Légère (345 g) et tolérante : idéale pour découvrir le padel.', 350.00, 7, '/images/store/racket-lime.webp'),
('Tube de 3 balles Pro',          'Balls',     'Balles pressurisées, homologuées pour la compétition.', 25.00, 40, '/images/store/balls-tube.svg'),
('Pack de 4 tubes de balles',     'Balls',     '12 balles pour toute la saison, à prix réduit.', 90.00, 0, '/images/store/balls-pack.svg'),
('Surgrips (lot de 3)',           'Grip',      'Fins et absorbants : une bonne prise en main même quand il fait chaud.', 18.00, 25, '/images/store/grip.svg'),
('Grip de remplacement Confort',  'Grip',      'Grip épais avec amorti, pour soulager le poignet.', 25.00, 12, '/images/store/grip.svg'),
('Sac thermique PadelPro',        'Bag',       'Deux compartiments isolés pour protéger 4 raquettes de la chaleur.', 180.00, 5, '/images/store/bag.svg'),
('Sac à dos padel',               'Bag',       'Compartiment raquette, poche chaussures et porte-gourde.', 140.00, 3, '/images/store/backpack.svg'),
('Bande de protection de cadre',  'Accessory', 'Film transparent qui protège le cadre des chocs contre les vitres et le sol.', 15.00, 30, '/images/store/protector.svg'),
('Poignets éponge (paire)',       'Accessory', 'Absorbent la transpiration pour garder les mains sèches.', 20.00, 18, '/images/store/wristbands.svg'),
('Bandeau éponge',                'Accessory', 'Bandeau élastique, garde la sueur loin des yeux.', 15.00, 10, '/images/store/headband.svg'),
('Gourde isotherme 750 ml',       'Accessory', 'Garde l''eau fraîche pendant 12 h, aux couleurs du club.', 45.00, 8, '/images/store/bottle.svg');
