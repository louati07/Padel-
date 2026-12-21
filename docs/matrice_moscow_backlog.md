# Matrice MoSCoW et backlog — PadelPro

Règle d'équipe : toutes les stories **MUST** et **SHOULD** sont livrées. Les **COULD** ne
sont commencées que lorsque tout le reste est terminé et testé.

| Priorité | ID | User story | Critère de réussite | État |
| --- | --- | --- | --- | --- |
| MUST | US-01 | En tant que joueur, je vois la liste des terrains actifs avec leur surface et leur tarif horaire. | La page Terrains se charge depuis `GET /api/courts?active=true`. | ✅ |
| MUST | US-02 | En tant que joueur, je réserve un terrain (nom, e-mail, téléphone, terrain, date, début, fin, code promo facultatif). | `POST /api/bookings` → 201, le prix est affiché, la ligne apparaît dans le tableau staff sans recharger la page. | ✅ |
| MUST | US-03 | En tant que staff, je liste, filtre, modifie, confirme, annule et supprime les réservations. | CRUD complet + transitions `PATCH` fonctionnelles depuis l'interface. | ✅ |
| MUST | US-04 | En tant que staff, je crée, modifie et supprime des terrains et des clients. | CRUD complet depuis l'interface. | ✅ |
| MUST | US-05 | En tant que staff, je vois un **score de priorité de confirmation (0–100)** avec une recommandation pour chaque réservation en attente. | Badge de score dans le tableau des réservations, calculé par le service de scoring. | ✅ |
| SHOULD | US-06 | En tant que staff, je gère les codes promo (liste, création, marquer utilisé / disponible, suppression). | La page Codes promo fonctionne. | ✅ |
| SHOULD | US-07 | En tant que staff, je vois un tableau de bord (réservations du jour, chiffre d'affaires du jour et du mois, terrains actifs, clients). | `GET /api/stats/dashboard` + page Tableau de bord. | ✅ |
| SHOULD | US-08 | Les saisies invalides affichent des erreurs claires (champs en rouge + message de l'API). | Les messages 400 / 409 / 422 sont affichés. | ✅ |
| COULD | US-09 | Connexion staff (jeton simple) avec les rôles SuperAdmin / Réceptionniste. | Seulement si tout ce qui précède est terminé et vert. | ✅ commencée une fois les MUST/SHOULD livrés et testés |
| COULD | US-10 | L'URL d'image du terrain est affichée sur les cartes. | La colonne `image_url` est affichée. | ✅ |
| COULD | US-13 | En tant que visiteur, j'envoie un message depuis la page Contact ; le staff le lit et le supprime dans l'espace staff. | `POST /api/contact-messages` → 201, page Messages. Aucun e-mail envoyé. | ✅ |
| COULD | US-14 | En tant que joueur, je retrouve le design du site d'origine : accueil, terrains (filtres, fiche), réservation par étapes, à propos, contact. | Pages publiques avec en-tête et pied de page communs. | ✅ |
| COULD | US-15 | En tant que staff, j'ouvre la fiche détaillée d'une réservation et je vois le planning du jour et la répartition du mois par statut. | Page `/admin/reservations/{id}` + tableau de bord complété. | ✅ |
| COULD | US-16 | En tant que joueur, je consulte la boutique du club (raquettes, balles, grips, sacs, accessoires) avec le prix et la disponibilité ; en tant que staff, je gère les articles et j'enregistre les ventes et les livraisons. | Page `/shop` (filtres par rayon, fiche article, « Réserver cet article » → Contact) ; page staff Boutique : le SuperAdmin crée, modifie, masque et supprime ; les deux rôles changent le stock. Stock jamais négatif (409). | ✅ |
| COULD | US-17 | En tant que staff, je vois les « Top fans » : les clients qui viennent le plus souvent. | `GET /api/stats/top-clients` : classement par nombre de venues confirmées ou terminées, puis par montant dépensé ; carte au tableau de bord avec lien vers leurs réservations. | ✅ |
| COULD | US-18 | En tant que staff, j'utilise une interface plus claire : actions en icônes explicites, terrains présentés en grandes cartes avec photo. | Chaque icône a une infobulle et un libellé lu par les lecteurs d'écran, une couleur = un sens (vert confirmer, orange annuler/fermer, rouge supprimer), une légende, confirmation avant d'annuler. Page Terrains staff en cartes comme la page publique. | ✅ |
| COULD | US-19 | En tant que visiteur, je découvre le club sur une page d'accueil marquante : vidéo d'ouverture, défilement fluide, terrains, raquette 3D reliée à la boutique. | Lisible sur ordinateur et téléphone ; utilisable au clavier ; version sans animation si le système le demande ; aucune erreur dans la console. | ✅ |
| WON'T | US-11 | Formulaire de contact avec envoi d'e-mail SMTP. | Exclu (nécessite des secrets, aucun intérêt pour l'évaluation). US-13 enregistre le message sans l'envoyer. | — |
| WON'T | US-12 | Paiement en ligne (réservations et boutique), application mobile, chat temps réel, téléversement d'images. | Exclu. La boutique (US-16) se paie à l'accueil du club. | — |

US-13 à US-19 ont été ajoutées après la séance 7, une fois toutes les MUST et SHOULD livrées.

## Découpage prévisionnel par séance

| Séance | Branche | Livrable démontré à l'audit |
| --- | --- | --- |
| S1 | `feature/s1-cadrage` | Sujet, 3 Must Have, choix de stack, dépôt avec README et `.gitignore`. |
| S2 | `feature/s2-database` | `init.sql`, PostgreSQL sous Docker, `SELECT` en direct. |
| S3 | `feature/s3-scoring-service` | Service de scoring + tests, démo Swagger (cas nominal 65, cas limite 20). |
| S4 | `feature/s4-backend-api` | API REST en couches, GET/POST en direct, persistance prouvée. |
| S5 | `feature/s5-frontend` | SPA React, ajout d'une réservation sans rechargement. |
| S6 | `feature/s6-tests` | Tests AAA verts, historique Git et PR. |
| S7 | `feature/s7-docker-final` | `docker compose up --build`, README complet, soutenance. |
| Après S7 | `feature/ui-legacy-design` | US-13, US-14, US-15 : design d'origine, page Contact, fiche réservation. |
| Après S7 | `feature/staff-auth` | US-09 : connexion du staff, rôles, gestion des comptes. |
| Après S7 | `feature/shop-and-staff-ux` | US-16, US-17, US-18 : boutique, top fans, actions en icônes et terrains en cartes. |
| Après S7 | `feature/landing-3d` | US-19 : page d'accueil avec vidéo, défilement fluide et raquettes 3D. |
