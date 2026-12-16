"""Input validation service for prediction requests."""

import numpy as np
import pandas as pd

from backend.config import DEFAULT_FEATURE_SET, DEFAULT_MODEL, FEATURE_SETS
from backend.preprocessing import (
    INTEGER_FEATURES,
    NUMERIC_RANGES,
    feature_columns,
    validate_features,
)


def validate_prediction_payload(payload):
    """Validate incoming JSON payload and return (clean_df, metadata, errors)."""
    if not isinstance(payload, dict):
        return None, None, ['Request body must be a valid JSON object.']

    # Support either flat fields or nested {"inputs": {...}}
    raw_inputs = payload.get('inputs') if isinstance(payload.get('inputs'), dict) else payload

    model_name = str(payload.get('model') or payload.get('model_name') or DEFAULT_MODEL).strip().lower()
    feature_set = str(payload.get('feature_set') or DEFAULT_FEATURE_SET).strip().lower()
    full_name = str(payload.get('fullName') or payload.get('full_name') or '').strip()

    errors = []
    if feature_set not in FEATURE_SETS:
        errors.append(f"Invalid feature_set '{feature_set}'. Must be one of: {list(FEATURE_SETS)}.")
        return None, None, errors

    numerical, categorical = feature_columns(feature_set)
    required_cols = list(numerical + categorical)

    missing = [col for col in required_cols if col not in raw_inputs or raw_inputs[col] is None or str(raw_inputs[col]).strip() == '']
    if missing:
        errors.append(f'Missing required feature fields: {missing}')
        return None, None, errors

    # Check numeric bounds and integer constraints explicitly for clear API error messages
    for col in numerical:
        val = raw_inputs[col]
        try:
            num = float(val)
            if np.isnan(num) or np.isinf(num):
                raise ValueError
        except (TypeError, ValueError):
            errors.append(f"Field '{col}' must be a valid number.")
            continue

        low, high = NUMERIC_RANGES[col]
        if not (low <= num <= high):
            upper_text = 'infinity' if np.isinf(high) else high
            errors.append(f"Field '{col}' must be between {low} and {upper_text}.")
        if col in INTEGER_FEATURES and num % 1 != 0:
            errors.append(f"Field '{col}' must be an integer.")

    for col in categorical:
        if not str(raw_inputs[col]).strip():
            errors.append(f"Field '{col}' must be a non-empty string.")

    if errors:
        return None, None, errors

    row = {col: raw_inputs[col] for col in required_cols}
    df = pd.DataFrame([row])
    validated_df = validate_features(df, feature_set=feature_set)

    metadata = {
        'model_name': model_name,
        'feature_set': feature_set,
        'full_name': full_name,
        'raw_inputs': row,
    }
    return validated_df, metadata, []