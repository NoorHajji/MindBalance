"""Prediction execution and response formatting service."""

import math

from backend.config import EXPECTED_MODELS
from backend.preprocessing import CLASS_NAMES
from backend.services.model_service import model_registry


def _build_recommendations(level, raw_inputs):
    usage = float(raw_inputs.get('Avg_Daily_Usage_Hours', 0))
    sleep = float(raw_inputs.get('Sleep_Hours_Per_Night', 8))
    affects = str(raw_inputs.get('Affects_Academic_Performance', '')).strip().lower()

    recs = []
    if usage >= 5:
        recs.append('Set a daily app timer to gradually reduce social media usage below 3–4 hours.')
    else:
        recs.append('Maintain your current healthy daily screen-time boundaries.')

    if sleep < 7:
        recs.append('Avoid screens 45 minutes before bed to improve nightly sleep duration.')
    else:
        recs.append('Keep your consistent sleep schedule to support focus and recovery.')

    if affects == 'yes' or level == 'High':
        recs.append('Use scheduled focus blocks with notifications silenced during study hours.')
    else:
        recs.append('Make time for offline activities such as exercise, reading, or in-person socializing.')

    return recs


def _format_factors_and_inputs(raw_inputs):
    label_map = {
        'Age': ('Age', lambda v: f'{int(float(v))} years'),
        'Gender': ('Gender', str),
        'Academic_Level': ('Academic level', str),
        'Avg_Daily_Usage_Hours': ('Average daily usage', lambda v: f'{float(v):g} hours'),
        'Most_Used_Platform': ('Most used platform', str),
        'Affects_Academic_Performance': ('Academic performance impact', str),
        'Sleep_Hours_Per_Night': ('Sleep hours', lambda v: f'{float(v):g} hours'),
        'Mental_Health_Score': ('Mental health score', lambda v: f'{int(float(v))}/10'),
        'Relationship_Status': ('Relationship status', str),
        'Conflicts_Over_Social_Media': ('Social media conflicts', lambda v: str(int(float(v)))),
    }

    formatted_inputs = []
    for col, val in raw_inputs.items():
        if col in label_map:
            label, formatter = label_map[col]
            formatted_inputs.append({'label': label, 'value': formatter(val)})
        else:
            formatted_inputs.append({'label': col, 'value': str(val)})

    factor_keys = [
        'Avg_Daily_Usage_Hours',
        'Sleep_Hours_Per_Night',
        'Affects_Academic_Performance',
        'Mental_Health_Score',
    ]
    factors = [
        {'label': label_map[k][0], 'value': label_map[k][1](raw_inputs[k])}
        for k in factor_keys
        if k in raw_inputs
    ]
    return formatted_inputs, factors


def _class_probabilities(pipeline, validated_df):
    """Return only validated estimator probabilities, in project class order."""
    predict_proba = getattr(pipeline, 'predict_proba', None)
    if not callable(predict_proba):
        return None

    classes = getattr(pipeline, 'classes_', None)
    if classes is None:
        return None
    scores = predict_proba(validated_df)[0]
    if len(classes) != len(scores) or len(classes) != len(CLASS_NAMES):
        return None

    probabilities = {}
    for cls_id, score in zip(classes, scores):
        if cls_id not in CLASS_NAMES or cls_id in probabilities:
            return None
        try:
            value = float(score)
        except (TypeError, ValueError, OverflowError):
            return None
        if not math.isfinite(value) or not 0 <= value <= 1:
            return None
        probabilities[cls_id] = value

    if not math.isclose(sum(probabilities.values()), 1.0, abs_tol=0.001):
        return None
    return [
        {'label': label, 'probability': round(probabilities[class_id], 4)}
        for class_id, label in CLASS_NAMES.items()
    ]


def run_prediction(validated_df, metadata):
    """Run inference on validated DataFrame and return Frontend-compatible dict."""
    model_key = metadata['model_name']
    feature_set = metadata['feature_set']
    raw_inputs = metadata['raw_inputs']

    pipeline = model_registry.get_model(model_key, feature_set)

    pred_idx = int(pipeline.predict(validated_df)[0])
    predicted_label = CLASS_NAMES.get(pred_idx, str(pred_idx))

    probabilities = _class_probabilities(pipeline, validated_df)

    display_model = f"{EXPECTED_MODELS.get(model_key, model_key.replace('_', ' ').title())} ({feature_set.capitalize()})"
    formatted_inputs, factors = _format_factors_and_inputs(raw_inputs)

    response = {
        'level': predicted_label,
        'class_id': pred_idx,
        'modelName': display_model,
        'model': model_key,
        'feature_set': feature_set,
        'probabilities': probabilities,
        'inputs': formatted_inputs,
        'factors': factors,
        'recommendations': _build_recommendations(predicted_label, raw_inputs),
    }
    if metadata.get('full_name'):
        response['fullName'] = metadata['full_name']

    return response
