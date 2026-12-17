"""Automated tests for health check and model inventory endpoints."""

import pytest

from backend.app import create_app


@pytest.fixture
def client():
    app = create_app()
    app.config['TESTING'] = True
    with app.test_client() as test_client:
        yield test_client


def test_health_endpoint(client):
    response = client.get('/api/health')
    assert response.status_code == 200
    data = response.get_json()
    assert data['status'] == 'ok'
    assert isinstance(data['loaded_models_count'], int)


def test_models_inventory_endpoint(client):
    response = client.get('/api/models')
    assert response.status_code == 200
    data = response.get_json()
    assert 'models' in data
    assert 'total_loaded' in data
    assert isinstance(data['models'], list)

    model_ids = {m['id'] for m in data['models']}
    assert model_ids == {'naive_bayes', 'random_forest', 'svm', 'xgboost', 'decision_tree'}
    assert data['total_loaded'] == 10
    assert all(variant['available'] for model in data['models'] for variant in model['variants'].values())


def test_registry_prefers_first_directory_and_ignores_baselines(tmp_path, monkeypatch):
    from backend.services import model_service

    preferred = tmp_path / 'preferred'
    legacy = tmp_path / 'saved_models'
    preferred.mkdir()
    legacy.mkdir()
    (preferred / 'decision_tree_full.joblib').touch()
    (legacy / 'decision_tree_full.joblib').touch()
    (legacy / 'decision_tree_reduced.joblib').touch()
    (legacy / 'logistic_regression_full.joblib').touch()
    (legacy / 'dummy_full.joblib').touch()

    loaded_paths = []

    def load(path):
        loaded_paths.append(path)
        return type('Pipeline', (), {'predict': lambda self, values: values})()

    monkeypatch.setattr(model_service.joblib, 'load', load)
    registry = model_service.ModelRegistry([preferred, legacy])
    assert loaded_paths == [
        preferred / 'decision_tree_full.joblib',
        legacy / 'decision_tree_reduced.joblib',
    ]
    decision_tree = next(model for model in registry.list_models()['models'] if model['id'] == 'decision_tree')
    assert all(variant['available'] for variant in decision_tree['variants'].values())
