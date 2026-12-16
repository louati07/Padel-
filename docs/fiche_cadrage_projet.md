# Fiche de cadrage — PadelPro

## 1. Identification

| Élément | Valeur |
| --- | --- |
| Nom du projet | **PadelPro** |
| Module | Projet Fédérateur IRM 2A – S1 |
| Membres | [Membre 1], [Membre 2], [Membre 3], [Membre 4] |
| Lien GitHub | [lien du dépôt à compléter] |
| Origine du sujet | Sujet et modèle de données repris d'un projet académique antérieur d'un membre de l'équipe, entièrement ré-implémenté pour ce module (à valider avec l'enseignant en séance 1). |

## 2. Problème concret

Beaucoup de clubs de padel gèrent encore leurs réservations **par téléphone, WhatsApp ou sur
un cahier papier**. Conséquences observées :

- **doubles réservations** : deux joueurs se présentent pour le même terrain au même créneau ;
- **annulations de dernière minute** : le créneau est perdu, le club ne peut pas le relouer ;
- **codes promo non suivis** : impossible de savoir si un code gagné lors d'un tournoi a déjà
  été utilisé, ni par qui ;
- **aucune vision du chiffre d'affaires** du jour ou du mois.

## 3. Public cible

| Public | Besoin principal |
| --- | --- |
| Joueurs | Voir les terrains disponibles et réserver un créneau en ligne, avec le prix affiché avant validation. |
| Réceptionnistes / gérants du club | Gérer les réservations (confirmer, annuler, modifier), les terrains, les clients et les codes promo ; savoir quelles réservations confirmer en priorité. |

## 4. Les 3 « Must Have »

1. **Réservation en ligne sans double réservation** : formulaire public, calcul automatique du
   prix (durée × tarif horaire − remise), refus d'un créneau qui chevauche une réservation
   existante.
2. **Gestion complète des réservations côté staff** (CRUD + confirmer / annuler), ainsi que
   des terrains et des clients.
3. **Score de priorité de confirmation (0–100)** calculé par un micro-service séparé : pour
   chaque réservation en attente, il recommande de confirmer tout de suite ou d'appeler
   d'abord le client, à partir de son historique (réservations honorées, annulations) et de la
   proximité du créneau.

## 5. Choix d'architecture

Architecture **3-tiers** imposée, avec un service métier optionnel :

```
Navigateur ──HTTP──▶ Frontend React (SPA)
                         │ REST / JSON
                         ▼
                     Backend FastAPI ──REST / JSON──▶ Service de scoring FastAPI
                         │ SQLAlchemy
                         ▼
                     PostgreSQL 16
```

| Choix | Justification |
| --- | --- |
| **PostgreSQL 16** | SGBD recommandé par le module ; contraintes `CHECK`, clés étrangères avec `ON DELETE` explicite, script `init.sql` exécuté automatiquement par l'image Docker. |
| **FastAPI (Python 3.12)** | Framework de la liste autorisée le plus proche de notre code Python d'origine ; validation automatique des données avec Pydantic ; documentation Swagger générée sur `/docs`. |
| **SQLAlchemy 2** | ORM standard en Python ; toutes les requêtes sont isolées dans la couche `repositories/`. |
| **Micro-service de scoring FastAPI** | Reprend le modèle fourni par l'enseignant ; séparé du backend pour pouvoir être testé seul et pour que l'application continue de fonctionner s'il tombe. |
| **React 18 + Vite + TypeScript** | Frontend SPA autorisé ; TypeScript en mode `strict` pour typer les modèles qui reflètent l'API ; Vite pour un démarrage rapide. |
| **Docker Compose** | Lancement de toute l'application en une seule commande : `docker compose up --build`. |

## 6. « Won't Have » (exclus du périmètre)

- Formulaire de contact avec envoi d'e-mail SMTP (demande des identifiants secrets, n'apporte
  rien à l'évaluation).
- Paiement en ligne.
- Application mobile.
- Chat en temps réel.
- Téléversement d'images (les terrains ont seulement une URL d'image optionnelle).
