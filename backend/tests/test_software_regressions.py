from types import SimpleNamespace
import pytest
from backend.app import create_app
from backend.config import EXPECTED_MODELS, FEATURE_SETS
from backend.services.model_service import model_registry
from backend.routes import prediction_routes, dataset_routes, results_routes, auth_routes
from backend.tests.test_prediction import SAMPLE_REDUCED_PAYLOAD, SAMPLE_FULL_PAYLOAD

@pytest.fixture
def client(tmp_path):
    app = create_app()
    app.config.update(TESTING=True, AUTH_DATABASE_PATH=str(tmp_path / 'users.sqlite3'))
    return app.test_client()

def make_pipeline(values, classes=(0, 1, 2), predicted=2):
    return SimpleNamespace(classes_=classes, predict=lambda _: [predicted],
                           predict_proba=lambda _: [values])

@pytest.mark.parametrize('values,classes,expected', [
    ([0,1,0], (0,1,2), [0,1,0]),
    ([1,0,0], (0,1,2), [1,0,0]),
    ([1/3]*3, (0,1,2), [0.3333]*3),
    ([0.7,0.2,0.1], (2,0,1), [0.2,0.1,0.7]),
    ([float('nan'),0,1], (0,1,2), None),
    ([float('inf'),0,1], (0,1,2), None),
    ([-0.1,0.2,0.9], (0,1,2), None),
    ([1.1,0,0], (0,1,2), None),
    ([0.2,0.2,0.2], (0,1,2), None),
    ([0.2,0.3,0.5], (0,0,2), None),
    ([0.2,0.3,0.5], (0,1,3), None),
    ([0.2,0.8], (0,1), None),
])
def test_probability_validation(client, monkeypatch, values, classes, expected):
    monkeypatch.setattr(model_registry, 'get_model', lambda *_: make_pipeline(values, classes))
    response = client.post('/api/predict', json=SAMPLE_REDUCED_PAYLOAD)
    assert response.status_code == 200
    body = response.get_json()
    assert body['level'] == 'High'  # predict() is authoritative even if argmax differs.
    if expected is None:
        assert body['probabilities'] is None
    else:
        assert [item['label'] for item in body['probabilities']] == ['Low','Moderate','High']
        assert [item['probability'] for item in body['probabilities']] == expected

def test_no_predict_proba(client, monkeypatch):
    pipeline = SimpleNamespace(predict=lambda _: [1])
    monkeypatch.setattr(model_registry, 'get_model', lambda *_: pipeline)
    response = client.post('/api/predict', json=SAMPLE_REDUCED_PAYLOAD)
    assert response.status_code == 200
    assert response.get_json()['level'] == 'Moderate'
    assert response.get_json()['probabilities'] is None

@pytest.mark.parametrize('model', EXPECTED_MODELS)
@pytest.mark.parametrize('view', FEATURE_SETS)
def test_saved_variant_probability(client, model, view):
    payload = dict(SAMPLE_FULL_PAYLOAD if view == 'full' else SAMPLE_REDUCED_PAYLOAD)
    payload.update(model=model, feature_set=view)
    res = client.post('/api/predict', json=payload)
    assert res.status_code == 200
    scores = res.get_json()['probabilities']
    assert scores is not None and len(scores) == 3
    assert abs(sum(item['probability'] for item in scores)-1) <= .001

def test_real_decision_tree_one_hot(client):
    payload = dict(SAMPLE_REDUCED_PAYLOAD, model='decision_tree', Gender='Female',
                   Avg_Daily_Usage_Hours=4, Sleep_Hours_Per_Night=7, Most_Used_Platform='Instagram')
    body = client.post('/api/predict', json=payload).get_json()
    assert [item['probability'] for item in body['probabilities']] == [0,1,0]

@pytest.mark.parametrize('module,service,method,path,body', [
    (prediction_routes,'run_prediction','POST','/api/predict',SAMPLE_REDUCED_PAYLOAD),
    (dataset_routes,'get_dataset_info','GET','/api/dataset',None),
    (dataset_routes,'get_dataset_statistics','GET','/api/dataset/statistics',None),
    (results_routes,'get_all_results','GET','/api/results',None),
    (results_routes,'get_models_comparison','GET','/api/results/comparison',None),
    (results_routes,'get_model_detail','GET','/api/results/svm/reduced',None),
    (auth_routes,'register_user','POST','/api/auth/register',{'email':'test@example.test','password':'sample-secret'}),
    (auth_routes,'authenticate_user','POST','/api/auth/login',{'email':'test@example.test','password':'sample-secret'}),
])
@pytest.mark.parametrize('error_type',[RuntimeError, ValueError, KeyError, FileNotFoundError])
def test_generic_internal_errors(client, monkeypatch, caplog, module, service, method, path, body, error_type):
    secret = 'C:/private/credentials.txt sample-secret test@example.test'
    def fail(*args, **kwargs):
        raise error_type(secret)
    monkeypatch.setattr(module, service, fail)
    response = client.open(path, method=method, json=body)
    assert response.status_code == 500
    data = response.get_json()
    assert data['error'] == 'An internal server error occurred. Please try again later.'
    assert len(data['request_id']) == 32
    assert data['request_id'] in caplog.text
    assert error_type.__name__ in caplog.text
    for value in ['C:/private/credentials.txt','sample-secret','test@example.test']:
        assert value not in response.get_data(as_text=True)
        assert value not in caplog.text
    second = client.open(path, method=method, json=body)
    assert second.get_json()['request_id'] != data['request_id']
