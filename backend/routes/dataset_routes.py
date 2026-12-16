"""Flask Blueprint for dataset retrieval, statistics, and CSV upload endpoints."""

from flask import Blueprint, jsonify, request

from backend.services.dataset_service import (
    get_dataset_info,
    get_dataset_statistics,
    save_uploaded_dataset,
)

dataset_bp = Blueprint("dataset", __name__, url_prefix="/api/dataset")


@dataset_bp.get("")
def get_dataset():
    """Return active dataset metadata, available datasets, and sample preview rows."""
    dataset_id = request.args.get("dataset_id")
    preview_rows = request.args.get("preview_rows", default=10, type=int)
    try:
        data = get_dataset_info(dataset_id=dataset_id, preview_rows=preview_rows)
        return jsonify(data), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
    except Exception as exc:
        return jsonify({"error": f"Failed to load dataset: {exc}"}), 500


@dataset_bp.get("/statistics")
def get_statistics():
    """Return EDA statistics, class balance, distributions, and target correlations."""
    dataset_id = request.args.get("dataset_id")
    try:
        stats = get_dataset_statistics(dataset_id=dataset_id)
        return jsonify(stats), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
    except Exception as exc:
        return jsonify({"error": f"Failed to compute dataset statistics: {exc}"}), 500


@dataset_bp.post("/upload")
def upload_dataset():
    """Validate and store an uploaded CSV dataset."""
    file_storage = request.files.get("file") or request.files.get("dataset")
    try:
        result = save_uploaded_dataset(file_storage)
        return jsonify(result), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Failed to upload dataset: {exc}"}), 500