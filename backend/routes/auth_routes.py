"""Account registration and session endpoints."""

from flask import Blueprint, jsonify, request, session

from backend.services.auth_service import RegistrationValidationError, authenticate_user, get_user, register_user

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _credentials():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None, (jsonify({"error": "Send email and password as JSON."}), 400)
    email = data.get("email")
    password = data.get("password")
    if not isinstance(email, str) or not isinstance(password, str):
        return None, (jsonify({"error": "Email and password are required."}), 400)
    return (email, password), None


@auth_bp.post("/register")
def register():
    credentials, error = _credentials()
    if error:
        return error
    email, password = credentials
    try:
        user = register_user(email, password)
    except RegistrationValidationError as validation_error:
        return jsonify({"error": str(validation_error)}), 400
    session.clear()
    session["user_id"] = user["id"]
    return jsonify({"user": user}), 201


@auth_bp.post("/login")
def login():
    credentials, error = _credentials()
    if error:
        return error
    email, password = credentials
    user = authenticate_user(email, password)
    if user is None:
        return jsonify({"error": "Email or password is incorrect."}), 401
    session.clear()
    session["user_id"] = user["id"]
    return jsonify({"user": user}), 200


@auth_bp.get("/me")
def current_user():
    user_id = session.get("user_id")
    user = get_user(user_id) if isinstance(user_id, int) else None
    if user is None:
        session.clear()
        return jsonify({"user": None}), 200
    return jsonify({"user": user}), 200


@auth_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"message": "You have been signed out."}), 200
