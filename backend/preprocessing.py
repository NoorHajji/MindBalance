"""Reusable data preparation for the MindBalance experiments."""

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

NUMERICAL_FEATURES = ['Age', 'Avg_Daily_Usage_Hours', 'Sleep_Hours_Per_Night']
CATEGORICAL_FEATURES = ['Gender', 'Academic_Level', 'Most_Used_Platform']
FEATURES = NUMERICAL_FEATURES + CATEGORICAL_FEATURES
TARGET = 'Addicted_Score'
CLASS_LABELS = ['Low', 'Moderate', 'High']


def prepare_supervised_data(raw, *, score_bins):
    """Validate records and return model inputs and experimental target labels."""
    data = raw.rename(columns=lambda name: name.strip()).copy()
    if not data.columns.is_unique:
        raise ValueError('Column names must be unique after trimming whitespace.')
    required = ['Student_ID', TARGET, *FEATURES]
    missing = sorted(set(required) - set(data.columns))
    if missing:
        raise ValueError(f'Missing columns: {missing}')

    data = data.drop_duplicates()
    if data['Student_ID'].isna().any() or data['Student_ID'].duplicated().any():
        raise ValueError('Review missing or repeated student IDs before splitting.')

    scores = pd.to_numeric(data[TARGET], errors='coerce')
    if not (scores.between(1, 10) & scores.mod(1).eq(0)).all():
        raise ValueError('Review missing or invalid addiction scores before creating labels.')
    y = pd.cut(scores, bins=score_bins, labels=CLASS_LABELS)
    if y.isna().any():
        raise ValueError('The score bins must cover every observed score.')
    y = y.rename('Addiction_Level')

    X = data[FEATURES].copy()
    ranges = {'Age': (1, 120), 'Avg_Daily_Usage_Hours': (0, 24), 'Sleep_Hours_Per_Night': (0, 24)}
    for feature, (minimum, maximum) in ranges.items():
        values = pd.to_numeric(X[feature], errors='coerce')
        X[feature] = values.where(values.between(minimum, maximum))
    for feature in CATEGORICAL_FEATURES:
        values = X[feature].astype('string').str.strip()
        values = values.replace('', pd.NA).astype(object)
        X[feature] = values.where(values.notna(), float('nan'))

    return X, y


def split_data(X, y):
    """Use the assignment's stratified 70/30 split and verify fold support."""
    counts = y.value_counts()
    if len(counts) != len(CLASS_LABELS) or (counts < 2).any():
        raise ValueError('Each target class needs enough rows for stratified splitting.')
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.30, random_state=42, stratify=y,
    )
    if (y_train.value_counts() < 5).any() or (y_test.value_counts() == 0).any():
        raise ValueError('Check class coverage in the test set and the five training folds.')
    return X_train, X_test, y_train, y_test


def create_preprocessor(numerical_features=NUMERICAL_FEATURES, categorical_features=CATEGORICAL_FEATURES):
    """Return a fresh transformer for fitting on training data or a CV fold."""
    numeric = Pipeline([
        ('imputer', SimpleImputer(strategy='median')),
        ('scaler', StandardScaler()),
    ])
    categorical = Pipeline([
        ('imputer', SimpleImputer(strategy='most_frequent')),
        ('encoder', OneHotEncoder(handle_unknown='ignore', sparse_output=False)),
    ])
    return ColumnTransformer([
        ('numeric', numeric, list(numerical_features)),
        ('categorical', categorical, list(categorical_features)),
    ], verbose_feature_names_out=False)
