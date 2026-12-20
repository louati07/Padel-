"""
Application settings, read from environment variables.

- In Docker, docker-compose.yml passes DATABASE_URL, AI_SERVICE_URL, CORS_ORIGINS,
  ADMIN_USERNAME and ADMIN_PASSWORD.
- In local development, they are read from the .env file at the project root
  (copied from .env.example).

There is deliberately NO default value for DATABASE_URL or ADMIN_PASSWORD: a password
must never be written in the code.
"""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str  # e.g. postgresql+psycopg://user:pass@localhost:5432/padelpro_db
    ai_service_url: str = "http://localhost:8000"
    cors_origins: str = "http://localhost:3000,http://localhost:4200"
    # First SuperAdmin, created at startup only if the admins table is empty (see app/bootstrap.py)
    admin_username: str | None = None
    admin_password: str | None = None
    # How long a staff login stays valid
    session_hours: int = 8

    # Look for a .env file in the project root (../.env) or in backend/ (.env).
    # Real environment variables always win over the file.
    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        """'http://a,http://b' -> ['http://a', 'http://b']"""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
