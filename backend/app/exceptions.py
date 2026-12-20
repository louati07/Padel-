"""
Domain exceptions raised by the services.

Services know nothing about HTTP: they raise these exceptions and the HTTP layer
(app/routers/errors.py) translates them into status codes.
"""


class DomainError(Exception):
    """Base class: carries a French message shown to the user."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class NotFoundError(DomainError):
    """The requested object does not exist (-> 404)."""


class BusinessRuleError(DomainError):
    """A business rule is violated, e.g. end time before start time (-> 400)."""


class ConflictError(DomainError):
    """Conflict with existing data: overlap, duplicate, invalid transition (-> 409)."""


class ScoringUnavailableError(DomainError):
    """The scoring micro-service cannot be reached (-> 503)."""


class UnauthorizedError(DomainError):
    """Not logged in, or the session has expired (-> 401)."""


class ForbiddenError(DomainError):
    """Logged in, but the role does not allow this action (-> 403)."""
