"""Local account storage and password verification for the web application."""

import re
import sqlite3
from contextlib import closing
from pathlib import Path

from flask import current_app
from werkzeug.security import check_password_hash, generate_password_hash


EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


class RegistrationValidationError(ValueError):
    """Invalid account registration details."""


def _database_path() -> Path:
    return Path(current_app.config["AUTH_DATABASE_PATH"])


def _connect() -> sqlite3.Connection:
    connection = sqlite3.connect(_database_path())
    connection.row_factory = sqlite3.Row
    return connection


def _ensure_table() -> None:
    path = _database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(_connect()) as connection:
        with connection:
            connection.execute(
                """CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )"""
            )


def register_user(email: str, password: str) -> dict:
    normalized_email = email.strip().lower()
    if len(normalized_email) > 254 or not EMAIL_PATTERN.fullmatch(normalized_email):
        raise RegistrationValidationError("Enter a valid email address.")
    if len(password) < 8 or len(password) > 128:
        raise RegistrationValidationError("Password must be between 8 and 128 characters.")

    _ensure_table()
    try:
        with closing(_connect()) as connection, connection:
            cursor = connection.execute(
                "INSERT INTO users (email, password_hash) VALUES (?, ?)",
                (normalized_email, generate_password_hash(password)),
            )
            return {"id": cursor.lastrowid, "email": normalized_email}
    except sqlite3.IntegrityError as error:
        raise RegistrationValidationError("An account with this email already exists.") from error


def authenticate_user(email: str, password: str) -> dict | None:
    normalized_email = email.strip().lower()
    _ensure_table()
    with closing(_connect()) as connection:
        user = connection.execute(
            "SELECT id, email, password_hash FROM users WHERE email = ?",
            (normalized_email,),
        ).fetchone()
    if user is None or not check_password_hash(user["password_hash"], password):
        return None
    return {"id": user["id"], "email": user["email"]}


def get_user(user_id: int) -> dict | None:
    _ensure_table()
    with closing(_connect()) as connection:
        user = connection.execute(
            "SELECT id, email FROM users WHERE id = ?", (user_id,)
        ).fetchone()
    return dict(user) if user else None
