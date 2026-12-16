"""Unit and route tests for model results, comparison, and evaluation detail APIs."""

import pytest
from flask import Flask

from backend.routes.results_routes import results_bp


@pytest.fixture()
def client():
    app = Flask(__name__)
    app.register_blueprint(results_bp)
    app.config["TESTING"] = True
    return app.test_client()


def test_get_all_results(client):
    res = client.get("/api/results")
    assert res.status_code == 200
    data = res.get_json()
    assert "models" in data
    assert "svm" in data["models"]


def test_get_models_comparison(client):
    res = client.get("/api/results/comparison")
    assert res.status_code == 200
    data = res.get_json()
    assert data["total_entries"] > 0
    assert data["best_model"] is not None


def test_get_model_detail_svm_reduced(client):
    res = client.get("/api/results/svm/reduced")
    assert res.status_code == 200
    data = res.get_json()
    assert data["model"] == "svm"
    assert data["feature_set"] == "reduced"
    assert data["confusion_matrix"] is not None
    assert data["roc_curves"] is not None


def test_invalid_model_returns_400(client):
    res = client.get("/api/results/unknown_model/full")
    assert res.status_code == 400