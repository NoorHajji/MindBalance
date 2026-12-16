"""Prediction API route."""

from flask import Blueprint, jsonify, request

from backend.services.prediction_service import run_prediction
from backend.services.validation_service import validate_prediction_payload

prediction_bp = Blueprint('prediction', __name__, url_prefix='/api')


@prediction_bp.post('/predict')
def predict():
    payload = request.get_json(silent=True)
    if payload is None:
        return jsonify({
            'error': 'Invalid or missing JSON request body.',
        }), 400

    validated_df, metadata, errors = validate_prediction_payload(payload)
    if errors:
        return jsonify({
            'error': 'Validation failed.',
            'details': errors,
        }), 400

    try:
        result = run_prediction(validated_df, metadata)
        return jsonify(result), 200
    except KeyError as exc:
        return jsonify({
            'error': 'Model not found.',
            'details': str(exc),
        }), 404
    except Exception as exc:
        return jsonify({
            'error': 'Prediction execution failed.',
            'details': str(exc),
        }), 500
