"""Main Flask application factory and entry point for MindBalance."""

import os
import secrets
from pathlib import Path
from uuid import uuid4
from werkzeug.exceptions import HTTPException

from flask import Flask, jsonify, request
from flask_cors import CORS

from backend.config import CORS_ORIGINS
from backend.routes.auth_routes import auth_bp
from backend.routes.dataset_routes import dataset_bp
from backend.routes.model_routes import model_bp
from backend.routes.prediction_routes import prediction_bp
from backend.routes.results_routes import results_bp


def _cors_origins():
    configured = os.environ.get('MINDBALANCE_CORS_ORIGINS', '')
    if configured.strip():
        origins = [origin.strip().rstrip('/') for origin in configured.split(',') if origin.strip()]
        if origins:
            return origins
    return CORS_ORIGINS


def _env_flag(name, default=False):
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {'1', 'true', 'yes', 'on'}


def create_app():
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=os.environ.get('MINDBALANCE_SECRET_KEY') or secrets.token_hex(32),
        AUTH_DATABASE_PATH=os.environ.get(
            'MINDBALANCE_AUTH_DATABASE',
            str(Path(app.instance_path) / 'users.sqlite3'),
        ),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SECURE=_env_flag('MINDBALANCE_COOKIE_SECURE'),
        SESSION_COOKIE_SAMESITE=os.environ.get('MINDBALANCE_SESSION_SAMESITE', 'Lax'),
    )
    CORS(app, resources={r'/api/*': {'origins': _cors_origins()}}, supports_credentials=True)

    app.register_blueprint(auth_bp)

    # Register Rama's Prediction & Model Management blueprints
    app.register_blueprint(model_bp)
    app.register_blueprint(prediction_bp)

    # Register Nour's Dataset & Results blueprints
    app.register_blueprint(dataset_bp)
    app.register_blueprint(results_bp)

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({'error': 'Endpoint not found.'}), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({'error': 'Method not allowed.'}), 405

    @app.errorhandler(Exception)
    def unexpected_error(error):
        if isinstance(error, HTTPException) and error.code < 500:
            return error
        request_id = uuid4().hex
        # Record code locations and exception type only; no messages, locals,
        # request body, headers, credentials, or filesystem paths.
        frames = []
        traceback = error.__traceback__
        while traceback is not None:
            code = traceback.tb_frame.f_code
            frames.append(f'{Path(code.co_filename).name}:{traceback.tb_lineno}:{code.co_name}')
            traceback = traceback.tb_next
        app.logger.error(
            'Internal error request_id=%s endpoint=%s type=%s frames=%s',
            request_id, request.endpoint, type(error).__name__, ' -> '.join(frames),
        )
        return jsonify({
            'error': 'An internal server error occurred. Please try again later.',
            'request_id': request_id,
        }), 500

    return app


app = create_app()

if __name__ == '__main__':
    app.run(
        host=os.environ.get('HOST', '127.0.0.1'),
        port=int(os.environ.get('PORT', '5000')),
        debug=_env_flag('FLASK_DEBUG'),
    )
