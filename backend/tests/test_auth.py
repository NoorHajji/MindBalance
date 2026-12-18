"""Account registration and login API tests."""

import pytest

from backend.app import create_app


@pytest.fixture
def client(tmp_path):
    app = create_app()
    app.config.update(
        TESTING=True,
        SECRET_KEY="test-only-session-key",
        AUTH_DATABASE_PATH=str(tmp_path / "users.sqlite3"),
    )
    with app.test_client() as test_client:
        yield test_client


def test_registration_creates_account_and_session(client):
    response = client.post(
        "/api/auth/register",
        json={"email": "Student@Example.com", "password": "balance123"},
    )
    assert response.status_code == 201
    assert response.get_json()["user"]["email"] == "student@example.com"
    assert client.get("/api/auth/me").get_json()["user"]["email"] == "student@example.com"


def test_registration_rejects_invalid_email_and_short_password(client):
    invalid_email = client.post(
        "/api/auth/register", json={"email": "not-an-email", "password": "balance123"}
    )
    short_password = client.post(
        "/api/auth/register", json={"email": "student@example.com", "password": "short"}
    )
    assert invalid_email.status_code == 400
    assert short_password.status_code == 400


def test_duplicate_email_and_wrong_password_are_rejected(client):
    details = {"email": "student@example.com", "password": "balance123"}
    assert client.post("/api/auth/register", json=details).status_code == 201
    assert client.post("/api/auth/register", json=details).status_code == 400
    assert client.post(
        "/api/auth/login", json={"email": details["email"], "password": "incorrect"}
    ).status_code == 401


def test_login_and_logout(client):
    details = {"email": "student@example.com", "password": "balance123"}
    client.post("/api/auth/register", json=details)
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").get_json()["user"] is None
    response = client.post("/api/auth/login", json=details)
    assert response.status_code == 200
    assert response.get_json()["user"]["email"] == details["email"]
