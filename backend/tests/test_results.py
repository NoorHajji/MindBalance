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
    assert "NaN" not in res.get_data(as_text=True)
    data = res.get_json()
    assert data["dataset"]["id"] == "default"
    assert "models" in data
    assert "svm" in data["models"]


def test_get_models_comparison_uses_cv_f1(client):
    res = client.get("/api/results/comparison")
    assert res.status_code == 200
    raw_text = res.get_data(as_text=True)
    assert "NaN" not in raw_text
    data = res.get_json()
    assert data["dataset"]["id"] == "default"
    assert data["selection_criterion"] == "cv_f1_mean"
    assert data["total_entries"] >= 8
    models_present = {row["model"] for row in data["comparison"]}
    assert {"naive_bayes", "decision_tree", "random_forest", "xgboost", "svm"}.issubset(models_present)
    assert data["best_model"] is not None
    max_cv_f1 = max(row["cv_f1_mean"] for row in data["comparison"] if row["cv_f1_mean"] is not None)
    assert data["best_model"]["cv_f1_mean"] == max_cv_f1


def test_random_forest_reduced_has_feature_importance(client):
    res = client.get("/api/results/random_forest/reduced")
    assert res.status_code == 200
    assert "NaN" not in res.get_data(as_text=True)
    data = res.get_json()
    assert data["dataset"]["id"] == "default"
    assert data["model"] == "random_forest"
    assert data["feature_set"] == "reduced"
    assert isinstance(data["feature_importance"], list)
    assert len(data["feature_importance"]) > 0
    assert data["confusion_matrix"] is not None
    assert data["roc_curves"] is not None


def test_get_model_detail_svm_reduced(client):
    res = client.get("/api/results/svm/reduced")
    assert res.status_code == 200
    data = res.get_json()
    assert data["model"] == "svm"
    assert data["feature_set"] == "reduced"
    assert data["confusion_matrix"] is not None
    assert data["roc_curves"] is not None


def test_invalid_model_and_dataset_binding(client):
    res_bad_model = client.get("/api/results/unknown_model/full")
    assert res_bad_model.status_code == 400

    res_missing_ds = client.get("/api/results/comparison?dataset_id=missing_file.csv")
    assert res_missing_ds.status_code == 404