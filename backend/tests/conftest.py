"""
Configuration commune des tests du backend.

Aucun test n'utilise une vraie base de données ni le réseau :
- les repositories sont remplacés par des MagicMock (tests des services) ;
- les services sont remplacés par des faux (tests des routes, via app.dependency_overrides).

app.config exige DATABASE_URL : on donne une valeur factice AVANT d'importer l'application.
SQLAlchemy ne se connecte qu'à la première requête, qui n'arrive jamais ici.
"""

import os

os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://test_user:test_pw@localhost:5432/test_db")
