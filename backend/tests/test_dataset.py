"""Unit and route tests for the selected project dataset and EDA API."""

import pytest
from flask import Flask

from backend.routes.dataset_routes import dataset_bp


@pytest.fixture()
def client():
    app = Flask(__name__)
    app.register_blueprint(dataset_bp)
    app.config["TESTING"] = True
    return app.test_client()


def test_get_dataset_info(client):
    res = client.get("/api/dataset")
    assert res.status_code == 200
    data = res.get_json()
    assert data["active_dataset"] == "default"
    assert data["rows"] > 0
    assert len(data["preview"]) <= 10


def test_get_dataset_statistics(client):
    res = client.get("/api/dataset/statistics")
    assert res.status_code == 200
    data = res.get_json()
    assert data["total_samples"] > 0
    assert len(data["class_balance"]) == 3
    assert "numeric_summary" in data


def test_get_missing_dataset_returns_404(client):
    res = client.get("/api/dataset?dataset_id=nonexistent_file.csv")
    assert res.status_code == 404


def test_csv_upload_is_not_exposed(client):
    assert client.post("/api/dataset/upload").status_code == 404
    datasets = client.get("/api/dataset").get_json()["available_datasets"]
    assert len(datasets) == 1
    assert datasets[0]["source"] == "default"
