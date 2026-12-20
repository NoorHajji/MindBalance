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


def test_results_use_only_saved_artifacts(client, monkeypatch):
    import joblib
    import sklearn.model_selection
    from sklearn.pipeline import Pipeline

    def forbidden(*args, **kwargs):
        pytest.fail("Results endpoints must not load or fit model pipelines")

    monkeypatch.setattr(joblib, "load", forbidden)
    monkeypatch.setattr(Pipeline, "fit", forbidden)
    monkeypatch.setattr(sklearn.model_selection, "cross_validate", forbidden)
    monkeypatch.setattr(sklearn.model_selection, "cross_val_score", forbidden)

    assert client.get("/api/results").status_code == 200
    comparison = client.get("/api/results/comparison").get_json()
    assert comparison["total_entries"] == 10
    assert len(comparison["leaders_by_feature_set"]["full"]) == 4
    assert comparison["leaders_by_feature_set"]["reduced"][0]["model"] == "svm"
    assert comparison["approved_assessment"] == {"model": "svm", "feature_set": "reduced"}
    for row in comparison["comparison"]:
        response = client.get(f"/api/results/{row['model']}/{row['feature_set']}")
        assert response.status_code == 200
        detail = response.get_json()
        assert detail["metrics"]["cv_accuracy_std"] is not None
        assert detail["metrics"]["initial_cv"]["cv_accuracy_std"] is not None
        assert detail["metrics"]["best_params"]
        assert detail["evaluation_id"] is None and detail["split_id"] is None

    svm = client.get("/api/results/svm/reduced").get_json()
    assert len(svm["feature_importance"]) == 6
    assert all(row["method"] == "permutation" and row["std"] >= 0 for row in svm["feature_importance"])


@pytest.mark.parametrize("newline", [b"\n", b"\r\n"], ids=["linux-lf", "windows-crlf"])
def test_all_saved_charts_survive_dataset_checkout_line_endings(client, monkeypatch, tmp_path, newline):
    from backend.services import results_service

    data = results_service.RAW_DATASET_PATH.read_bytes().replace(b"\r\n", b"\n")
    dataset = tmp_path / results_service.RAW_DATASET_PATH.name
    dataset.write_bytes(data.replace(b"\n", newline))
    monkeypatch.setattr(results_service, "RAW_DATASET_PATH", dataset)

    expected_importance = {
        ("naive_bayes", "full"): 0, ("naive_bayes", "reduced"): 0,
        ("decision_tree", "full"): 27, ("decision_tree", "reduced"): 20,
        ("random_forest", "full"): 27, ("random_forest", "reduced"): 20,
        ("xgboost", "full"): 27, ("xgboost", "reduced"): 20,
        ("svm", "full"): 0, ("svm", "reduced"): 6,
    }
    for (model, view), importance_count in expected_importance.items():
        response = client.get(f"/api/results/{model}/{view}")
        assert response.status_code == 200
        detail = response.get_json()
        matrix = detail["confusion_matrix"]
        assert matrix["labels"] == ["Low", "Moderate", "High"]
        assert len(matrix["matrix"]) == 3
        assert all(len(row) == 3 for row in matrix["matrix"])
        assert sum(sum(row) for row in matrix["matrix"]) == 212
        curves = detail["roc_curves"]["curves"]
        assert {curve["label"] for curve in curves} == {"Low", "Moderate", "High"}
        assert all(len(curve["fpr"]) == len(curve["tpr"]) > 1 for curve in curves)
        assert len(detail["feature_importance"] or []) == importance_count

    comparison = client.get("/api/results/comparison").get_json()
    assert comparison["total_entries"] == 10


def test_changed_dataset_content_still_rejects_saved_charts(client, monkeypatch, tmp_path):
    from backend.services import results_service

    original = results_service.RAW_DATASET_PATH.read_bytes()
    dataset = tmp_path / results_service.RAW_DATASET_PATH.name
    # A changed header is a real byte-content change, not a newline conversion.
    changed = original.replace(b"Student_ID", b"Student_Identifier", 1)
    assert changed != original
    dataset.write_bytes(changed)
    monkeypatch.setattr(results_service, "RAW_DATASET_PATH", dataset)

    detail = client.get("/api/results/svm/reduced").get_json()
    assert detail["confusion_matrix"] is None
    assert detail["roc_curves"] is None
    assert detail["feature_importance"] is None
