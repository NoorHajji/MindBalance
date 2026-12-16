"""Automated tests for the /api/predict endpoint."""

import pytest

from backend.app import create_app
from backend.services.model_service import model_registry


@pytest.fixture
def client():
    app = create_app()
    app.config['TESTING'] = True
    with app.test_client() as test_client:
        yield test_client


SAMPLE_FULL_PAYLOAD = {
    'model': 'random_forest',
    'feature_set': 'full',
    'fullName': 'Rama Odeh',
    'Age': 21,
    'Gender': 'Female',
    'Academic_Level': 'Undergraduate',
    'Avg_Daily_Usage_Hours': 5.5,
    'Most_Used_Platform': 'Instagram',
    'Affects_Academic_Performance': 'Yes',
    'Sleep_Hours_Per_Night': 6.0,
    'Mental_Health_Score': 6,
    'Relationship_Status': 'Single',
    'Conflicts_Over_Social_Media': 3,
}

SAMPLE_REDUCED_PAYLOAD = {
    'model': 'naive_bayes',
    'feature_set': 'reduced',
    'Age': 20,
    'Gender': 'Male',
    'Academic_Level': 'Undergraduate',
    'Avg_Daily_Usage_Hours': 2.5,
    'Most_Used_Platform': 'YouTube',
    'Sleep_Hours_Per_Night': 8.0,
}


def test_predict_full_success(client):
    if ('random_forest', 'full') not in model_registry._models:
        pytest.skip('random_forest (full) model artifact not loaded')

    response = client.post('/api/predict', json=SAMPLE_FULL_PAYLOAD)
    assert response.status_code == 200
    data = response.get_json()
    assert data['level'] in {'Low', 'Moderate', 'High'}
    assert len(data['probabilities']) == 3
    total_prob = sum(item['probability'] for item in data['probabilities'])
    assert abs(total_prob - 1.0) < 0.02
    assert data['fullName'] == 'Rama Odeh'


def test_predict_reduced_success(client):
    if ('naive_bayes', 'reduced') not in model_registry._models:
        pytest.skip('naive_bayes (reduced) model artifact not loaded')

    response = client.post('/api/predict', json=SAMPLE_REDUCED_PAYLOAD)
    assert response.status_code == 200
    data = response.get_json()
    assert data['level'] in {'Low', 'Moderate', 'High'}
    assert len(data['probabilities']) == 3


def test_predict_missing_field_returns_400(client):
    invalid = dict(SAMPLE_REDUCED_PAYLOAD)
    del invalid['Age']
    response = client.post('/api/predict', json=invalid)
    assert response.status_code == 400
    assert 'Validation failed' in response.get_json()['error']


def test_predict_out_of_range_returns_400(client):
    invalid = dict(SAMPLE_REDUCED_PAYLOAD)
    invalid['Sleep_Hours_Per_Night'] = 30  # Impossible (> 24h)
    response = client.post('/api/predict', json=invalid)
    assert response.status_code == 400


def test_predict_unknown_model_returns_404(client):
    payload = dict(SAMPLE_REDUCED_PAYLOAD)
    payload['model'] = 'non_existent_model'
    response = client.post('/api/predict', json=payload)
    assert response.status_code == 404