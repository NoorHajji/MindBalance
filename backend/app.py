"""Main Flask application factory and entry point for MindBalance."""

from flask import Flask, jsonify
from flask_cors import CORS

from backend.config import CORS_ORIGINS
from backend.routes.model_routes import model_bp
from backend.routes.prediction_routes import prediction_bp


def create_app():
    app = Flask(__name__)
    CORS(app, resources={r'/api/*': {'origins': CORS_ORIGINS}})

    # Register Rama's Prediction & Model Management blueprints
    app.register_blueprint(model_bp)
    app.register_blueprint(prediction_bp)

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({'error': 'Endpoint not found.'}), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({'error': 'Method not allowed.'}), 405

    return app


app = create_app()

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
