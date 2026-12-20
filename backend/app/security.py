"""
Password and session-token helpers.

- Passwords are hashed with bcrypt (salted, slow on purpose): the database never
  contains a password, only its hash.
- A session token is a long random string given to the browser after login. The
  database stores only its SHA-256 fingerprint, so a stolen database dump cannot be
  used to log in.
"""

import hashlib
import secrets

import bcrypt

# bcrypt only reads the first 72 bytes of a password (bcrypt 5 refuses longer ones)
MAX_PASSWORD_BYTES = 72


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("ascii")


def verify_password(password: str, password_hash: str) -> bool:
    data = password.encode("utf-8")
    if len(data) > MAX_PASSWORD_BYTES:
        return False  # can never match: no stored password is that long
    return bcrypt.checkpw(data, password_hash.encode("ascii"))


def new_session_token() -> str:
    """43 random URL-safe characters (256 bits)."""
    return secrets.token_urlsafe(32)


def token_fingerprint(token: str) -> str:
    """SHA-256 of the token, as stored in admin_sessions.token_hash."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
