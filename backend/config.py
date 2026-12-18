"""Configuration settings for the MindBalance Prediction API."""

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_SEARCH_DIRS = [
    BASE_DIR / 'backend' / 'models',
    BASE_DIR / 'models',
    BASE_DIR / 'saved_models',
    BASE_DIR / 'results',
]

EXPECTED_MODELS = {
    'naive_bayes': 'Naive Bayes',
    'random_forest': 'Random Forest',
    'svm': 'Support Vector Machine (SVM)',
    'xgboost': 'XGBoost',
    'decision_tree': 'Decision Tree',
}

FEATURE_SETS = ('full', 'reduced')
# Approved selection in results/comparison/selection.json.
DEFAULT_MODEL = 'svm'
DEFAULT_FEATURE_SET = 'reduced'

MAX_DATASET_UPLOAD_BYTES = 5 * 1024 * 1024

CORS_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
]