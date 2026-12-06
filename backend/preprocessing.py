import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


NUMERICAL_FEATURES = [
    'Age',
    'Avg_Daily_Usage_Hours',
    'Sleep_Hours_Per_Night'
]

CATEGORICAL_FEATURES = [
    'Gender',
    'Academic_Level',
    'Most_Used_Platform'
]

FEATURE_COLUMNS = NUMERICAL_FEATURES + CATEGORICAL_FEATURES

DROP_COLUMNS = [
    'Country'
]

TARGET_COLUMN = 'Addicted_Score'

TARGET_LABELS = [
    'Low',
    'Moderate',
    'High'
]

DEFAULT_SCORE_BINS = [0, 4, 6, 10]


def validate_features(data):

    X = data[FEATURE_COLUMNS].copy()

    for column in NUMERICAL_FEATURES:

        X[column] = pd.to_numeric(
            X[column],
            errors='coerce'
        )

        X[column] = X[column].replace(
            [np.inf, -np.inf],
            np.nan
        )

    X.loc[
        (X['Age'] <= 0) |
        (X['Age'] > 120) |
        (X['Age'] % 1 != 0),
        'Age'
    ] = np.nan

    X.loc[
        (X['Avg_Daily_Usage_Hours'] < 0) |
        (X['Avg_Daily_Usage_Hours'] > 24),
        'Avg_Daily_Usage_Hours'
    ] = np.nan

    X.loc[
        (X['Sleep_Hours_Per_Night'] < 0) |
        (X['Sleep_Hours_Per_Night'] > 24),
        'Sleep_Hours_Per_Night'
    ] = np.nan

    for column in CATEGORICAL_FEATURES:

        X[column] = X[column].map(
            lambda value: str(value).strip()
            if pd.notna(value)
            else np.nan
        )

        X[column] = X[column].replace(
            r'^\s*$',
            np.nan,
            regex=True
        )

    return X


def prepare_supervised_data(data, score_bins=None):

    if score_bins is None:
        score_bins = DEFAULT_SCORE_BINS

    if (
        len(score_bins) != 4
        or score_bins[0] != 0
        or score_bins[-1] != 10
        or not np.all(np.diff(score_bins) > 0)
    ):
        raise ValueError('Invalid score boundaries.')

    required_columns = FEATURE_COLUMNS + [TARGET_COLUMN]

    missing_columns = [
        column
        for column in required_columns
        if column not in data.columns
    ]

    if missing_columns:
        raise ValueError(
            'Missing required columns: ' + str(missing_columns)
        )

    df = data.copy()

    df = df.drop_duplicates().reset_index(drop=True)

    if 'Student_ID' in df.columns:

        student_ids = (
            df['Student_ID']
            .astype('string')
            .str.strip()
        )

        if student_ids.isna().any() or student_ids.eq('').any():
            raise ValueError(
                'Missing student IDs require review.'
            )

        if student_ids.duplicated().any():
            raise ValueError(
                'Repeated student IDs require review.'
            )

    df = df.drop(
        columns=DROP_COLUMNS,
        errors='ignore'
    )

    scores = pd.to_numeric(
        df[TARGET_COLUMN],
        errors='coerce'
    )

    valid_scores = (
        scores.notna() &
        scores.between(1, 10) &
        (scores % 1 == 0)
    )

    if not valid_scores.all():
        raise ValueError(
            'Invalid or missing target scores require review.'
        )

    y = pd.cut(
        scores,
        bins=score_bins,
        labels=TARGET_LABELS,
        right=True
    )

    y = y.rename('Addiction_Level')

    X = validate_features(df)

    if y.isna().any():
        raise ValueError(
            'Target classification contains missing values.'
        )

    if y.nunique() != len(TARGET_LABELS):
        raise ValueError(
            'Not all target classes are represented.'
        )

    return X, y


def split_data(X, y):

    return train_test_split(
        X,
        y,
        test_size=0.30,
        random_state=42,
        stratify=y
    )


def create_preprocessor():

    numerical_pipeline = Pipeline([
        (
            'imputer',
            SimpleImputer(
                strategy='median',
                keep_empty_features=True
            )
        ),
        (
            'scaler',
            StandardScaler()
        )
    ])

    categorical_pipeline = Pipeline([
        (
            'imputer',
            SimpleImputer(
                strategy='most_frequent',
                keep_empty_features=True
            )
        ),
        (
            'encoder',
            OneHotEncoder(
                handle_unknown='ignore',
                sparse_output=False
            )
        )
    ])

    preprocessor = ColumnTransformer(
        [
            (
                'numerical',
                numerical_pipeline,
                NUMERICAL_FEATURES
            ),
            (
                'categorical',
                categorical_pipeline,
                CATEGORICAL_FEATURES
            )
        ],
        remainder='drop',
        verbose_feature_names_out=False
    )

    return preprocessor