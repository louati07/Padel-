# Répartition du travail dans l'équipe

> Proposition de découpage. Chaque membre **commite sa propre part depuis son propre compte
> GitHub** (au moins 2 commits par séance) et ouvre ses Pull Requests, relues et fusionnées
> par un autre membre. À compléter avec les vrais noms.

## Rôles

| Rôle | Membre | Compte GitHub |
| --- | --- | --- |
| Chef de projet / documentation | [Membre 1] | [@compte1] |
| Développeur Backend + Base de données | [Membre 2] | [@compte2] |
| Développeur Frontend | [Membre 3] | [@compte3] |
| DevOps / Qualité (Docker, tests, CI) | [Membre 4] | [@compte4] |

## Fichiers dont chaque rôle est responsable

| Rôle | Fichiers et dossiers | Ce qu'il doit savoir expliquer |
| --- | --- | --- |
| Chef de projet / docs | `README.md`, `docs/fiche_cadrage_projet.md`, `docs/matrice_moscow_backlog.md`, `docs/soutenance_canevas.md`, `docs/repartition_equipe.md`, `.github/pull_request_template.md` | Le problème, le public cible, la MoSCoW, le plan de la soutenance, le workflow Git (branches + PR) |
| Backend + BDD | `database/init.sql`, `docs/modele_donnees.md`, `backend/app/` (models, schemas, repositories, services, routers), `docs/api.md` | Les 4 tables et leurs contraintes, les couches routeur → service → repository, les règles R1–R14, pourquoi `Decimal`, la requête de chevauchement |
| Frontend | `frontend/src/` (models, services, components, pages, styles), `frontend/index.html`, `frontend/vite.config.ts` | Le rôle de `apiClient.ts`, pourquoi les composants n'appellent jamais `fetch`, le routage, l'affichage des erreurs et des badges |
| DevOps / Qualité | `docker-compose.yml`, les 3 `Dockerfile` et `.dockerignore`, `frontend/nginx.conf`, `.env.example`, `backend/tests/`, `ai_service/test_scoring_service.py`, `.github/workflows/tests.yml`, `docs/architecture.md` | `depends_on` + healthcheck, réseau Docker (nom de service vs localhost), CORS, le build multi-étapes, le motif AAA et les Mocks |
| Service de scoring (à partager, par ex. Backend + Chef de projet) | `ai_service/scoring_service.py`, `docs/algorithme_scoring.md` | La formule, la justification de chaque coefficient, les cas limites (7 j / 8 j), ce qui se passe si le service est arrêté |

## Répartition par séance (suggestion)

| Séance | Branche | Membre principal | Relecteur de la PR |
| --- | --- | --- | --- |
| S1 — Cadrage | `feature/s1-cadrage` | [Membre 1] | [Membre 2] |
| S2 — Base de données | `feature/s2-database` | [Membre 2] | [Membre 4] |
| S3 — Service de scoring | `feature/s3-scoring-service` | [Membre 2] + [Membre 1] | [Membre 3] |
| S4 — API backend | `feature/s4-backend-api` | [Membre 2] | [Membre 4] |
| S5 — Frontend | `feature/s5-frontend` | [Membre 3] | [Membre 1] |
| S6 — Tests et qualité | `feature/s6-tests` | [Membre 4] | [Membre 2] |
| S7 — Docker et soutenance | `feature/s7-docker-final` | [Membre 4] + [Membre 1] | [Membre 3] |

À chaque séance, **tous** les membres commitent quelque chose (une page, un test, une section de
documentation…), même en dehors de leur rôle principal.

## Règles communes

- Ne jamais commiter directement sur `main` : une branche `feature/...` + une Pull Request.
- Messages de commit au format *Conventional Commits* (`feat(api): ...`, `fix(front): ...`,
  `test(api): ...`, `docs: ...`).
- Ne jamais commiter `.env` ni aucun mot de passe. Avant chaque commit :
  `git diff --cached | grep -inE "password|secret|token|api_key"`.
- Lancer les tests avant d'ouvrir une PR (`python -m pytest -v` dans `backend/` et `ai_service/`,
  `npm run build` dans `frontend/`).
