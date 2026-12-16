## Résumé des changements

<!-- Décrire en 2-3 phrases ce que fait cette Pull Request et pourquoi. -->

- Branche : `feature/...`
- User stories concernées : US-..

## Tests réalisés

- [ ] `python -m pytest -v` vert dans `ai_service/`
- [ ] `python -m pytest -v` vert dans `backend/`
- [ ] Testé manuellement dans le navigateur / Swagger (décrire le scénario ci-dessous)
- [ ] `docker compose up --build` démarre sans erreur
- [ ] Aucun fichier secret (`.env`, mot de passe, jeton) dans le diff
      (`git diff --cached | grep -inE "password|secret|token|api_key"`)
- [ ] Aucun `node_modules/`, `dist/`, `__pycache__/`, `.venv/` dans le diff

Scénario de test manuel :

## Relecture binôme

- Relecteur : @<pseudo-github-du-relecteur>
- [ ] Le relecteur a lu le code et peut l'expliquer à l'oral
- [ ] Le relecteur a lancé l'application ou les tests sur sa machine
