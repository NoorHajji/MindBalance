"""Flask Blueprint for model results, comparison tables, and evaluation artifacts."""

from flask import Blueprint, jsonify, request

from backend.services.results_service import (
    get_all_results,
    get_model_detail,
    get_models_comparison,
)

results_bp = Blueprint("results", __name__, url_prefix="/api/results")


@results_bp.get("")
def list_results():
    """Return all saved model metrics and CSV summaries from results/."""
    dataset_id = request.args.get("dataset_id")
    try:
        data = get_all_results(dataset_id=dataset_id)
        return jsonify(data), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Failed to load results: {exc}"}), 500


@results_bp.get("/comparison")
def compare_models():
    """Return unified comparison metrics across all models and feature sets."""
    feature_set = request.args.get("feature_set")
    dataset_id = request.args.get("dataset_id")
    try:
        data = get_models_comparison(feature_set=feature_set, dataset_id=dataset_id)
        return jsonify(data), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Failed to build model comparison: {exc}"}), 500


@results_bp.get("/<string:model>/<string:feature_set>")
def model_details(model: str, feature_set: str):
    """Return detailed metrics, confusion matrix, ROC curves, and feature importance."""
    dataset_id = request.args.get("dataset_id")
    try:
        data = get_model_detail(model_name=model, feature_set=feature_set, dataset_id=dataset_id)
        return jsonify(data), 200
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
    except Exception as exc:
        return jsonify({"error": f"Failed to load model results: {exc}"}), 500