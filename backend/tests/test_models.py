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
    assert {'naive_bayes', 'random_forest', 'svm', 'logistic_regression', 'decision_tree'}.issubset(model_ids)
