"""Configuration tests for local development and Render hosting."""

from backend.app import create_app


def test_cors_uses_only_configured_deployment_origin(monkeypatch):
    monkeypatch.setenv("MINDBALANCE_CORS_ORIGINS", "https://class-demo.onrender.com")
    app = create_app()
    response = app.test_client().options(
        "/api/auth/login",
        headers={
            "Origin": "https://class-demo.onrender.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert response.headers["Access-Control-Allow-Origin"] == "https://class-demo.onrender.com"
    assert response.headers["Access-Control-Allow-Credentials"] == "true"


def test_local_defaults_and_render_cookie_settings(monkeypatch):
    for key in (
        "MINDBALANCE_CORS_ORIGINS",
        "MINDBALANCE_COOKIE_SECURE",
        "MINDBALANCE_SESSION_SAMESITE",
    ):
        monkeypatch.delenv(key, raising=False)
    local_app = create_app()
    assert local_app.config["SESSION_COOKIE_SECURE"] is False
    assert local_app.config["SESSION_COOKIE_SAMESITE"] == "Lax"

    monkeypatch.setenv("MINDBALANCE_COOKIE_SECURE", "true")
    monkeypatch.setenv("MINDBALANCE_SESSION_SAMESITE", "None")
    render_app = create_app()
    assert render_app.config["SESSION_COOKIE_SECURE"] is True
    assert render_app.config["SESSION_COOKIE_SAMESITE"] == "None"
