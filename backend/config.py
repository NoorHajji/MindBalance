"""Configuration settings for the MindBalance Prediction API."""

from pathlib import Path

BASE_DIR = Path.cwd()

MODEL_SEARCH_DIRS = [
    BASE_DIR / 'results',
    BASE_DIR / 'backend' / 'models',
]

EXPECTED_MODELS = {
    'naive_bayes': 'Naive Bayes',
    'random_forest': 'Random Forest',
    'svm': 'Support Vector Machine (SVM)',
    'logistic_regression': 'Logistic Regression',
    'decision_tree': 'Decision Tree',
    'xgboost': 'XGBoost',
}

FEATURE_SETS = ('full', 'reduced')

DEFAULT_MODEL = 'svm'
DEFAULT_FEATURE_SET = 'reduced'

CORS_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
]
