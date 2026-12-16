"""Model evaluation results loader, comparison builder, and visualization data service."""

import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import auc, confusion_matrix, roc_auc_score, roc_curve
from sklearn.preprocessing import label_binarize

from backend.preprocessing import CLASS_NAMES, prepare_shared_data, shared_partition

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RESULTS_DIR = PROJECT_ROOT / "results"
COMPARISON_DIR = RESULTS_DIR / "comparison"
MODELS_DIRS = [PROJECT_ROOT / "backend" / "models", RESULTS_DIR]
RAW_DATASET_PATH = PROJECT_ROOT / "data" / "raw" / "students_social_media_addiction.csv"

SUPPORTED_MODELS = ("naive_bayes", "decision_tree", "random_forest", "xgboost", "svm")
SUPPORTED_FEATURE_SETS = ("full", "reduced")

MODEL_DISPLAY_NAMES = {
    "naive_bayes": "Naive Bayes",
    "decision_tree": "Decision Tree",
    "random_forest": "Random Forest",
    "xgboost": "XGBoost",
    "svm": "Support Vector Machine (SVM)",
}


def _read_json_safe(path: Path) -> dict | list | None:
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


def _pick_metric(source: dict, *keys) -> float | None:
    if not isinstance(source, dict):
        return None
    for key in keys:
        if key in source and source[key] is not None:
            try:
                return round(float(source[key]), 4)
            except (TypeError, ValueError):
                continue
    return None


def _extract_view_metrics(raw_data: dict, feature_set: str) -> dict | None:
    """Normalize different teammate JSON structures into a unified schema."""
    if not isinstance(raw_data, dict):
        return None

    view_block = raw_data.get(feature_set)
    if view_block is None and feature_set == "full":
        view_block = raw_data
    if not isinstance(view_block, dict):
        return None

    baseline_cv = view_block.get("baseline_cv", view_block.get("cv", {}))
    tuning_cv = view_block.get("tuning_cv", view_block.get("tuning", {}))
    final_test = view_block.get("final_test", view_block.get("test", view_block))

    return {
        "cv_accuracy_mean": _pick_metric(
            tuning_cv, "tuned_cv_accuracy_mean", "cv_accuracy_mean", "accuracy_mean"
        ) or _pick_metric(baseline_cv, "cv_accuracy_mean", "accuracy_mean"),
        "cv_accuracy_std": _pick_metric(
            tuning_cv, "tuned_cv_accuracy_std", "cv_accuracy_std", "accuracy_std"
        ) or _pick_metric(baseline_cv, "cv_accuracy_std", "accuracy_std"),
        "cv_f1_mean": _pick_metric(
            tuning_cv, "tuned_cv_f1_macro_mean", "cv_f1_macro_mean", "cv_f1_mean", "f1_mean"
        ) or _pick_metric(baseline_cv, "cv_f1_macro_mean", "cv_f1_mean", "f1_mean"),
        "cv_f1_std": _pick_metric(
            tuning_cv, "tuned_cv_f1_macro_std", "cv_f1_macro_std", "cv_f1_std", "f1_std"
        ) or _pick_metric(baseline_cv, "cv_f1_macro_std", "cv_f1_std", "f1_std"),
        "test_accuracy": _pick_metric(final_test, "test_accuracy", "accuracy"),
        "test_precision": _pick_metric(
            final_test, "test_precision_macro", "test_precision", "precision_macro", "precision"
        ),
        "test_recall": _pick_metric(
            final_test, "test_recall_macro", "test_recall", "recall_macro", "recall"
        ),
        "test_f1": _pick_metric(
            final_test, "test_f1_macro", "test_f1", "f1_macro", "f1_score", "f1"
        ),
        "test_roc_auc": _pick_metric(
            final_test, "test_roc_auc_ovr_macro", "test_roc_auc", "roc_auc_ovr", "roc_auc"
        ),
        "best_params": tuning_cv.get("best_params") or view_block.get("best_params"),
        "raw": view_block,
    }


def _load_csv_results(csv_path: Path) -> list[dict]:
    if not csv_path.exists():
        return []
    try:
        df = pd.read_csv(csv_path).replace({np.nan: None})
        return df.to_dict(orient="records")
    except Exception:
        return []


def _find_saved_model_path(model_name: str, feature_set: str) -> Path | None:
    candidates = [
        f"{model_name}_{feature_set}.joblib",
        f"{model_name}_{feature_set}.pkl",
    ]
    for directory in MODELS_DIRS:
        for filename in candidates:
            path = directory / filename
            if path.exists():
                return path
    return None


def _compute_eval_artifacts_from_model(model_name: str, feature_set: str) -> dict:
    """Compute confusion matrix, ROC curves, and feature importance from a saved model."""
    model_path = _find_saved_model_path(model_name, feature_set)
    if model_path is None or not RAW_DATASET_PATH.exists():
        return {
            "confusion_matrix": None,
            "roc_curves": None,
            "feature_importance": None,
        }

    pipeline = joblib.load(model_path)
    df = pd.read_csv(RAW_DATASET_PATH)
    features, y, groups = prepare_shared_data(df)
    _, test_idx, _ = shared_partition(y, groups)

    X_test = features[feature_set].iloc[test_idx]
    y_test = y.iloc[test_idx]
    class_labels = [CLASS_NAMES[i] for i in sorted(CLASS_NAMES)]

    y_pred = pipeline.predict(X_test)
    cm = confusion_matrix(y_test, y_pred, labels=sorted(CLASS_NAMES))
    cm_payload = {
        "labels": class_labels,
        "matrix": cm.tolist(),
    }

    roc_payload = None
    if hasattr(pipeline, "predict_proba"):
        y_proba = pipeline.predict_proba(X_test)
        y_test_bin = label_binarize(y_test, classes=sorted(CLASS_NAMES))
        curves = []
        for idx, label in enumerate(class_labels):
            fpr, tpr, _ = roc_curve(y_test_bin[:, idx], y_proba[:, idx])
            curves.append({
                "label": label,
                "fpr": [round(float(v), 4) for v in fpr],
                "tpr": [round(float(v), 4) for v in tpr],
                "auc": round(float(auc(fpr, tpr)), 4),
            })
        macro_auc = roc_auc_score(y_test, y_proba, multi_class="ovr", average="macro")
        roc_payload = {
            "macro_auc": round(float(macro_auc), 4),
            "curves": curves,
        }

    # Feature importance if supported by the estimator
    importance_payload = None
    estimator = pipeline.named_steps.get("model") if hasattr(pipeline, "named_steps") else pipeline
    preprocessor = pipeline.named_steps.get("preprocessor") if hasattr(pipeline, "named_steps") else None

    if preprocessor is not None and hasattr(preprocessor, "get_feature_names_out"):
        feature_names = preprocessor.get_feature_names_out().tolist()
    else:
        feature_names = X_test.columns.tolist()

    importances = None
    if hasattr(estimator, "feature_importances_"):
        importances = np.asarray(estimator.feature_importances_, dtype=float)
    elif hasattr(estimator, "coef_"):
        coef = np.asarray(estimator.coef_, dtype=float)
        importances = np.mean(np.abs(coef), axis=0) if coef.ndim > 1 else np.abs(coef)

    if importances is not None and len(importances) == len(feature_names):
        ranked = sorted(
            [
                {"feature": str(name), "importance": round(float(score), 5)}
                for name, score in zip(feature_names, importances)
            ],
            key=lambda item: item["importance"],
            reverse=True,
        )
        importance_payload = ranked

    return {
        "confusion_matrix": cm_payload,
        "roc_curves": roc_payload,
        "feature_importance": importance_payload,
    }


def get_all_results() -> dict:
    """Return all available model metric files and CSV summaries from results/."""
    models_data = {}
    for model_name in SUPPORTED_MODELS:
        json_data = _read_json_safe(RESULTS_DIR / f"{model_name}_metrics.json")
        if json_data is not None:
            models_data[model_name] = json_data

    csv_summaries = {}
    for csv_name in ("baseline_results.csv", "decision_tree_results.csv", "xgboost_cv_results.csv"):
        rows = _load_csv_results(RESULTS_DIR / csv_name)
        if rows:
            csv_summaries[csv_name] = rows

    comparison_files = {}
    if COMPARISON_DIR.exists():
        for path in sorted(COMPARISON_DIR.glob("*.json")):
            data = _read_json_safe(path)
            if data is not None:
                comparison_files[path.name] = data
        for path in sorted(COMPARISON_DIR.glob("*.csv")):
            rows = _load_csv_results(path)
            if rows:
                comparison_files[path.name] = rows

    return {
        "models": models_data,
        "csv_summaries": csv_summaries,
        "comparison_artifacts": comparison_files,
    }


def get_models_comparison(feature_set: str | None = None) -> dict:
    """Build a unified side-by-side comparison table across all available models."""
    if feature_set and feature_set not in SUPPORTED_FEATURE_SETS:
        raise ValueError(f"Invalid feature_set '{feature_set}'. Choose from {SUPPORTED_FEATURE_SETS}.")

    target_sets = (feature_set,) if feature_set else SUPPORTED_FEATURE_SETS
    rows = []

    for model_name in SUPPORTED_MODELS:
        raw_json = _read_json_safe(RESULTS_DIR / f"{model_name}_metrics.json")
        if raw_json is not None:
            for fset in target_sets:
                normalized = _extract_view_metrics(raw_json, fset)
                if normalized is not None:
                    rows.append({
                        "model": model_name,
                        "display_name": MODEL_DISPLAY_NAMES.get(model_name, model_name),
                        "feature_set": fset,
                        "cv_accuracy_mean": normalized["cv_accuracy_mean"],
                        "cv_accuracy_std": normalized["cv_accuracy_std"],
                        "cv_f1_mean": normalized["cv_f1_mean"],
                        "cv_f1_std": normalized["cv_f1_std"],
                        "test_accuracy": normalized["test_accuracy"],
                        "test_precision": normalized["test_precision"],
                        "test_recall": normalized["test_recall"],
                        "test_f1": normalized["test_f1"],
                        "test_roc_auc": normalized["test_roc_auc"],
                    })

    # Identify best model by test_f1 (falling back to test_accuracy)
    scored_rows = [r for r in rows if r.get("test_f1") is not None or r.get("test_accuracy") is not None]
    best_model = None
    if scored_rows:
        best_model = max(
            scored_rows,
            key=lambda r: (r.get("test_f1") or -1.0, r.get("test_accuracy") or -1.0),
        )

    return {
        "comparison": rows,
        "best_model": best_model,
        "total_entries": len(rows),
    }


def get_model_detail(model_name: str, feature_set: str) -> dict:
    """Return full metrics, confusion matrix, ROC curves, and feature importance for one model."""
    model_key = model_name.strip().lower()
    fset_key = feature_set.strip().lower()

    if model_key not in SUPPORTED_MODELS:
        raise ValueError(f"Unknown model '{model_name}'. Supported models: {list(SUPPORTED_MODELS)}")
    if fset_key not in SUPPORTED_FEATURE_SETS:
        raise ValueError(f"Unknown feature_set '{feature_set}'. Supported: {list(SUPPORTED_FEATURE_SETS)}")

    raw_json = _read_json_safe(RESULTS_DIR / f"{model_key}_metrics.json")
    metrics = _extract_view_metrics(raw_json, fset_key) if raw_json is not None else None
    model_path = _find_saved_model_path(model_key, fset_key)

    if metrics is None and model_path is None:
        raise FileNotFoundError(
            f"No saved results or model file found for '{model_key}' ({fset_key})."
        )

    artifacts = _compute_eval_artifacts_from_model(model_key, fset_key)

    return {
        "model": model_key,
        "display_name": MODEL_DISPLAY_NAMES.get(model_key, model_key),
        "feature_set": fset_key,
        "metrics": {
            k: v for k, v in (metrics or {}).items() if k != "raw"
        },
        "confusion_matrix": artifacts["confusion_matrix"],
        "roc_curves": artifacts["roc_curves"],
        "feature_importance": artifacts["feature_importance"],
        "model_saved": model_path is not None,
    }