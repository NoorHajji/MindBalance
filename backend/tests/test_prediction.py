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
@pytest.mark.parametrize('field', ['Country', 'Student_ID', 'fullName', 'Mental_Health_Score'])
def test_predict_rejects_unexpected_nested_features(client, field):
    inputs = {key: value for key, value in SAMPLE_REDUCED_PAYLOAD.items()
              if key not in {'model', 'feature_set'}}
    response = client.post('/api/predict', json={'inputs': {**inputs, field: 'unexpected'}})
    assert response.status_code == 400
    assert field in response.get_json()['details'][0]


def test_predict_rejects_unexpected_flat_features(client):
    response = client.post('/api/predict', json={**SAMPLE_REDUCED_PAYLOAD, 'Country': 'Canada'})
    assert response.status_code == 400
    assert 'Country' in response.get_json()['details'][0]


@pytest.mark.parametrize('age', [True, 20.5, 'NaN', 'Infinity', 121])
def test_predict_rejects_invalid_age(client, age):
    response = client.post('/api/predict', json={**SAMPLE_REDUCED_PAYLOAD, 'Age': age})
    assert response.status_code == 400
    assert 'Age' in response.get_json()['details'][0]


def test_default_prediction_matches_explicit_svm_reduced(client):
    inputs = {key: value for key, value in SAMPLE_REDUCED_PAYLOAD.items()
              if key not in {'model', 'feature_set'}}
    default = client.post('/api/predict', json={'inputs': inputs})
    explicit = client.post('/api/predict', json={'model': 'svm', 'feature_set': 'reduced', 'inputs': inputs})
    assert default.status_code == explicit.status_code == 200
    assert default.get_json() == explicit.get_json()
    assert default.get_json()['model'] == 'svm'
    assert default.get_json()['feature_set'] == 'reduced'


def test_predict_rejects_bad_json_and_feature_set(client):
    assert client.post('/api/predict', data='{', content_type='application/json').status_code == 400
    assert client.post('/api/predict', json={'inputs': []}).status_code == 400
    assert client.post('/api/predict', json={**SAMPLE_REDUCED_PAYLOAD, 'feature_set': 'invalid'}).status_code == 400


def test_unavailable_decision_tree_returns_404(client, monkeypatch):
    monkeypatch.delitem(model_registry._models, ('decision_tree', 'reduced'))
    response = client.post('/api/predict', json={**SAMPLE_REDUCED_PAYLOAD, 'model': 'decision_tree'})
    assert response.status_code == 404
    assert response.get_json()['error'] == 'Model not found.'
