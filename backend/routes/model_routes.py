"""Health check and model inventory API routes."""

from flask import Blueprint, jsonify

from backend.services.model_service import model_registry

model_bp = Blueprint('models', __name__, url_prefix='/api')


@model_bp.get('/health')
def health_check():
    inventory = model_registry.list_models()
    return jsonify({
        'status': 'ok',
        'service': 'MindBalance Prediction API',
        'loaded_models_count': inventory['total_loaded'],
    }), 200


@model_bp.get('/models')
def get_models():
    inventory = model_registry.list_models()
    return jsonify(inventory), 200
