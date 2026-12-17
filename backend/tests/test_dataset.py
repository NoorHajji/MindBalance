"""Unit and route tests for dataset management, statistics, and upload APIs."""

import io
import pytest
from flask import Flask
from werkzeug.datastructures import FileStorage
from werkzeug.exceptions import RequestEntityTooLarge

from backend.routes.dataset_routes import dataset_bp
from backend.services import dataset_service
from backend.routes.results_routes import results_bp


@pytest.fixture()
def client(tmp_path, monkeypatch):
    app = Flask(__name__)
    monkeypatch.setattr(dataset_service, "UPLOADS_DIR", tmp_path)
    app.register_blueprint(dataset_bp)
    app.register_blueprint(results_bp)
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


def test_public_upload_is_disabled(client, tmp_path, monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("Public requests must not call the dataset import helper")

    monkeypatch.setattr(dataset_service, "save_uploaded_dataset", forbidden)
    for payload in ({}, {"file": (io.BytesIO(b"Age\n20\n"), "survey.csv")}):
        response = client.post("/api/dataset/upload", data=payload, content_type="multipart/form-data")
        assert response.status_code == 410
        assert "disabled" in response.get_json()["error"]
    assert not list(tmp_path.iterdir())


def import_csv(data, name="survey.csv", **kwargs):
    with io.BytesIO(data) as stream:
        return dataset_service.save_uploaded_dataset(FileStorage(stream, filename=name), **kwargs)


def test_internal_import_valid_and_invalid_csv(client):
    with pytest.raises(ValueError, match="Only .csv files"):
        import_csv(b"hello", "bad.txt")

    csv_content = (
        "Student_ID,Age,Avg_Daily_Usage_Hours,Sleep_Hours_Per_Night,"
        "Gender,Academic_Level,Most_Used_Platform,Addicted_Score\n"
        "9001,20,4.5,7.0,Female,Undergraduate,Instagram,6\n"
    ).encode("utf-8")
    payload = import_csv(csv_content)
    assert payload["dataset"]["id"].endswith("--survey.csv")
    assert payload["dataset"]["name"] == "survey.csv"
    assert payload["dataset"]["rows"] == 1


def test_duplicate_internal_imports_are_isolated(client):
    header = b"Age,Avg_Daily_Usage_Hours,Sleep_Hours_Per_Night,Gender,Academic_Level,Most_Used_Platform\n"
    def imported_id(age):
        row = f"{age},3,7,Female,Undergraduate,Instagram\n".encode()
        return import_csv(header + row)["dataset"]["id"]

    first, second = imported_id(20), imported_id(25)
    assert first != second
    for dataset_id, age in ((first, 20), (second, 25)):
        query = {"dataset_id": dataset_id}
        stats = client.get("/api/dataset/statistics", query_string=query).get_json()
        assert stats["numeric_summary"]["Age"]["mean"] == age
        assert client.get("/api/results/svm/reduced", query_string=query).status_code == 400
    assert client.get("/api/dataset", query_string={"dataset_id": f"../{first}"}).status_code == 404


@pytest.mark.parametrize(("data", "limit", "error"), [
    (b"A" * 200, 100, RequestEntityTooLarge),
    (b"", 1000, ValueError),
    (b'Age,Gender\n"20,Female\n', 1000, ValueError),
    (b"Age,Avg_Daily_Usage_Hours,Sleep_Hours_Per_Night,Gender,Academic_Level,Most_Used_Platform\n999,3,7,Female,Undergraduate,Instagram\n", 1000, ValueError),
])
def test_failed_internal_import_leaves_no_files(client, tmp_path, data, limit, error):
    with pytest.raises(error):
        import_csv(data, max_bytes=limit)
    assert not list(tmp_path.iterdir())
