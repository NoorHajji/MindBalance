"""Shared feature schemas, validation, and evaluation partitions for MindBalance."""

import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import (
    GroupShuffleSplit, StratifiedGroupKFold, StratifiedKFold, train_test_split,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


REDUCED_NUMERIC = ('Age', 'Avg_Daily_Usage_Hours', 'Sleep_Hours_Per_Night')
REDUCED_CATEGORICAL = ('Gender', 'Academic_Level', 'Most_Used_Platform')
FEATURE_SETS = {
    'full': (
        REDUCED_NUMERIC + ('Mental_Health_Score', 'Conflicts_Over_Social_Media'),
        REDUCED_CATEGORICAL + ('Affects_Academic_Performance', 'Relationship_Status'),
    ),
    'reduced': (REDUCED_NUMERIC, REDUCED_CATEGORICAL),
}
TARGET_COLUMN = 'Addicted_Score'
TARGET_LABELS = ('Low', 'Moderate', 'High')
CLASS_NAMES = dict(enumerate(TARGET_LABELS))
DEFAULT_SCORE_BINS = [0, 4, 6, 10]
RANDOM_STATE = 42
TEST_SIZE = 0.30
N_SPLITS = 5

# Hours per day have a physical upper limit. The project form uses a 1–10
# well-being scale. A conflict count must be a nonnegative integer.
NUMERIC_RANGES = {
    'Age': (1, 120),
    'Avg_Daily_Usage_Hours': (0, 24),
    'Sleep_Hours_Per_Night': (0, 24),
    'Mental_Health_Score': (1, 10),
    'Conflicts_Over_Social_Media': (0, np.inf),
}
INTEGER_FEATURES = {'Age', 'Conflicts_Over_Social_Media'}


def feature_columns(feature_set):
    if feature_set not in FEATURE_SETS:
        raise ValueError(f'Unknown feature set: {feature_set!r}. Choose full or reduced.')
    return FEATURE_SETS[feature_set]


def validate_features(data, feature_set='reduced'):
    """Select model inputs and mark invalid values missing without fitting anything."""
    numerical, categorical = feature_columns(feature_set)
    columns = list(numerical + categorical)
    missing = sorted(set(columns) - set(data.columns))
    if missing:
        raise ValueError(f'Missing feature columns: {missing}')
    X = data[columns].copy()
    for column in numerical:
        values = pd.to_numeric(X[column], errors='coerce').replace([np.inf, -np.inf], np.nan)
        valid = values.between(*NUMERIC_RANGES[column])
        if column in INTEGER_FEATURES:
            valid &= values.mod(1).eq(0)
        X[column] = values.where(valid)
    for column in categorical:
        values = X[column].astype('string').str.strip().replace('', pd.NA).astype(object)
        X[column] = values.where(values.notna(), np.nan)
    return X


def _clean_records(data):
    cleaned = data.rename(columns=lambda name: name.strip())
    if not cleaned.columns.is_unique:
        raise ValueError('Column names must be unique after stripping whitespace.')
    cleaned = cleaned.drop_duplicates().copy()
    if 'Student_ID' in cleaned:
        ids = cleaned['Student_ID'].astype('string').str.strip()
        if ids.isna().any() or ids.eq('').any():
            raise ValueError('Missing student IDs require review.')
        if ids.duplicated().any():
            raise ValueError('Repeated student IDs require review.')
        cleaned.index = pd.Index(ids, name='Student_ID')
        cleaned = cleaned.sort_index()
    else:
        cleaned = cleaned.reset_index(drop=True)
    return cleaned


def _encode_target(data, score_bins):
    bins = DEFAULT_SCORE_BINS if score_bins is None else score_bins
    if len(bins) != 4 or bins[0] != 0 or bins[-1] != 10 or not np.all(np.diff(bins) > 0):
        raise ValueError('Invalid score boundaries.')
    if TARGET_COLUMN not in data:
        raise ValueError(f'Missing target column: {TARGET_COLUMN}')
    scores = pd.to_numeric(data[TARGET_COLUMN], errors='coerce')
    if not (scores.between(1, 10) & scores.mod(1).eq(0)).all():
        raise ValueError('Invalid or missing target scores require review.')
    y = pd.cut(scores, bins=bins, labels=list(CLASS_NAMES)).astype('int64').rename('Addiction_Level')
    if set(y) != set(CLASS_NAMES):
        raise ValueError('All three target classes must be represented.')
    return y


def prepare_supervised_data(data, score_bins=None, *, feature_set='reduced'):
    """Prepare one input view. For model comparisons use prepare_shared_data."""
    cleaned = _clean_records(data)
    return validate_features(cleaned, feature_set), _encode_target(cleaned, score_bins)


def input_groups(X):
    """Assign identical validated input rows, including matching missingness, one group."""
    codes, _ = pd.factorize(pd.MultiIndex.from_frame(X))
    return pd.Series(codes, index=X.index, name='Input_Group')


def duplicate_responses(X, y):
    """Return all members of same-label repeats and input groups with conflicting labels."""
    records = X.assign(Addiction_Level=y, Input_Group=input_groups(X))
    same_label = records.duplicated(subset=['Input_Group', 'Addiction_Level'], keep=False)
    conflicting = records.groupby('Input_Group')['Addiction_Level'].transform('nunique').gt(1)
    return (
        records.loc[same_label].sort_values('Input_Group'),
        records.loc[conflicting].sort_values('Input_Group'),
    )


def prepare_shared_data(data, score_bins=None):
    """Keep distinct students and return paired views with groups from common inputs."""
    if 'Student_ID' not in {name.strip() for name in data.columns}:
        raise ValueError('Student_ID is required to identify shared partitions.')
    cleaned = _clean_records(data)
    y = _encode_target(cleaned, score_bins)
    features = {name: validate_features(cleaned, name) for name in FEATURE_SETS}
    # Every full-view duplicate is also a reduced-view duplicate.
    return features, y, input_groups(features['reduced'])


def shared_partition(y, groups):
    """Return positional train/test indices and reusable training-relative CV folds."""
    if not y.index.is_unique or not y.index.equals(groups.index):
        raise ValueError('Groups must align with unique sample IDs.')
    rows = np.arange(len(y))
    if groups.is_unique:
        train, test = train_test_split(rows, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=y)
    else:
        # Compare deterministic group splits to the requested total and per-class test sizes.
        labels = y.to_numpy()
        class_sizes = np.bincount(labels, minlength=len(CLASS_NAMES))
        target_size = len(rows) * TEST_SIZE
        target_counts = class_sizes * TEST_SIZE
        candidates = GroupShuffleSplit(n_splits=512, test_size=TEST_SIZE, random_state=RANDOM_STATE)
        best = None
        for train_candidate, test_candidate in candidates.split(rows, labels, groups):
            test_counts = np.bincount(labels[test_candidate], minlength=len(CLASS_NAMES))
            if (test_counts == 0).any() or ((class_sizes - test_counts) < N_SPLITS).any():
                continue
            error = abs(len(test_candidate) - target_size) / len(rows)
            error += np.mean(np.abs(test_counts - target_counts) / class_sizes)
            if best is None or error < best[0]:
                best = (error, train_candidate, test_candidate)
                if len(test_candidate) == round(target_size) and np.array_equal(test_counts, np.round(target_counts)):
                    break
        if best is None:
            raise ValueError('Could not find a group-safe holdout with all classes.')
        _, train, test = best

    _check_partition(y, groups, train, test)
    y_train, train_groups = y.iloc[train], groups.iloc[train]
    split_class = StratifiedKFold if train_groups.is_unique else StratifiedGroupKFold
    splitter = split_class(n_splits=N_SPLITS, shuffle=True, random_state=RANDOM_STATE)
    folds = list(splitter.split(np.zeros(len(train)), y_train, train_groups if not train_groups.is_unique else None))
    for fit, validation in folds:
        _check_partition(y_train, train_groups, fit, validation)
    if not np.array_equal(np.sort(np.concatenate([validation for _, validation in folds])), np.arange(len(train))):
        raise ValueError('Each training sample must appear in exactly one validation fold.')
    return train, test, folds


def _check_partition(y, groups, left, right):
    if set(y.index[left]) & set(y.index[right]) or set(groups.iloc[left]) & set(groups.iloc[right]):
        raise ValueError('Sample IDs or identical input groups cross a partition boundary.')
    if set(y.iloc[left]) != set(CLASS_NAMES) or set(y.iloc[right]) != set(CLASS_NAMES):
        raise ValueError('A partition is missing a target class.')


def split_data(X, y):
    """Prepare a single-view split. Use shared_partition for view comparisons."""
    train, test, _ = shared_partition(y, input_groups(X))
    return X.iloc[train], X.iloc[test], y.iloc[train], y.iloc[test]


def create_preprocessor(feature_set='reduced'):
    """Return a new, unfitted transformer for the specified input view."""
    numerical, categorical = feature_columns(feature_set)
    numerical_pipeline = Pipeline([
        ('imputer', SimpleImputer(strategy='median', keep_empty_features=True)),
        ('scaler', StandardScaler()),
    ])
    categorical_pipeline = Pipeline([
        ('imputer', SimpleImputer(strategy='most_frequent', keep_empty_features=True)),
        ('encoder', OneHotEncoder(handle_unknown='ignore', sparse_output=False)),
    ])
    return ColumnTransformer([
        ('numerical', numerical_pipeline, list(numerical)),
        ('categorical', categorical_pipeline, list(categorical)),
    ], remainder='drop', verbose_feature_names_out=False)
