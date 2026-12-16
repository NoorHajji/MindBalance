"""Unit and route tests for dataset management, statistics, and upload APIs."""

import io
import pytest
from flask import Flask

from backend.routes.dataset_routes import dataset_bp
from backend.services.dataset_service import UPLOADS_DIR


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


def test_upload_valid_and_invalid_csv(client):
    # Invalid extension should return 400
    bad_res = client.post(
        "/api/dataset/upload",
        data={"file": (io.BytesIO(b"hello"), "bad.txt")},
        content_type="multipart/form-data",
    )
    assert bad_res.status_code == 400

    # Valid CSV with required reduced columns
    csv_content = (
        "Student_ID,Age,Avg_Daily_Usage_Hours,Sleep_Hours_Per_Night,"
        "Gender,Academic_Level,Most_Used_Platform,Addicted_Score\n"
        "9001,20,4.5,7.0,Female,Undergraduate,Instagram,6\n"
    ).encode("utf-8")
    test_filename = "pytest_sample_upload.csv"
    try:
        ok_res = client.post(
            "/api/dataset/upload",
            data={"file": (io.BytesIO(csv_content), test_filename)},
            content_type="multipart/form-data",
        )
        assert ok_res.status_code == 201
        payload = ok_res.get_json()
        assert payload["dataset"]["id"] == test_filename
        assert payload["dataset"]["rows"] == 1
    finally:
        uploaded = UPLOADS_DIR / test_filename
        if uploaded.exists():
            uploaded.unlink()