"""Model evaluation results loader, comparison builder, and visualization data service."""

from hashlib import sha256
import json
import math
from pathlib import Path
from statistics import fmean, pstdev

import numpy as np
import pandas as pd

from backend.config import MODEL_SEARCH_DIRS
from backend.preprocessing import N_SPLITS
from backend.services.dataset_service import DEFAULT_DATASET_ID, resolve_dataset_path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RESULTS_DIR = PROJECT_ROOT / "results"
COMPARISON_DIR = RESULTS_DIR / "comparison"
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


class ResultsValidationError(ValueError):
    """Invalid request for saved evaluation results."""


class ResultsNotFoundError(FileNotFoundError):
    """No saved evaluation artifacts match the request."""


def sanitize_for_json(value):
    """Recursively convert NaN/Inf and NumPy scalars into JSON-safe Python values (None for NaN)."""
    if value is None:
        return None
    if isinstance(value, (bool, str)):
        return value
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (float, np.floating)):
        fval = float(value)
        return None if (math.isnan(fval) or math.isinf(fval)) else fval
    if isinstance(value, np.ndarray):
        return [sanitize_for_json(item) for item in value.tolist()]
    if isinstance(value, dict):
        return {str(k): sanitize_for_json(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [sanitize_for_json(item) for item in value]
    try:
        if pd.isna(value):
            return None
    except Exception:
        pass
    return value


def _read_json_safe(path: Path):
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
                fval = float(source[key])
                if math.isnan(fval) or math.isinf(fval):
                    return None
                return round(fval, 4)
            except (TypeError, ValueError):
                continue
    return None


def _load_csv_results(csv_path: Path) -> list[dict]:
    if not csv_path.exists():
        return []
    try:
        df = pd.read_csv(csv_path)
        return sanitize_for_json(df.to_dict(orient="records"))
    except Exception:
        return []


def _find_saved_model_path(model_name: str, feature_set: str) -> Path | None:
    candidates = [
        f"{model_name}_{feature_set}.joblib",
        f"{model_name}_{feature_set}.pkl",
    ]
    for directory in MODEL_SEARCH_DIRS:
        for filename in candidates:
            path = directory / filename
            if path.exists():
                return path
    return None


def _extract_view_metrics(model_name: str, raw_data, feature_set: str) -> dict | None:
    """Normalize teammate JSON/CSV structures into a unified schema."""
    view_block = None

    if isinstance(raw_data, dict):
        container = raw_data.get("views", raw_data)
        view_block = container.get(feature_set)
        if view_block is None and feature_set == "full" and "reduced" not in container:
            view_block = container
    elif isinstance(raw_data, list):
        for entry in raw_data:
            if isinstance(entry, dict):
                fset = str(entry.get("Feature Set", entry.get("feature_set", ""))).strip().lower()
                if fset == feature_set:
                    view_block = entry
                    break

    if not isinstance(view_block, dict):
        return None

    tuning_cv = view_block.get("tuning_cv", view_block.get("tuning", {}))
    final_test = view_block.get("final_test", view_block.get("test", view_block))

    return {
        "cv_accuracy_mean": _pick_metric(tuning_cv, "tuned_cv_accuracy_mean", "cv_accuracy_mean", "accuracy_mean"),
        "cv_accuracy_std": _pick_metric(tuning_cv, "tuned_cv_accuracy_std", "cv_accuracy_std", "accuracy_std"),
        "cv_f1_mean": _pick_metric(tuning_cv, "tuned_cv_f1_macro_mean", "cv_f1_mean", "f1_mean"),
        "cv_f1_std": _pick_metric(tuning_cv, "tuned_cv_f1_macro_std", "cv_f1_std", "f1_std"),
        "test_accuracy": _pick_metric(final_test, "test_accuracy", "accuracy", "Accuracy"),
        "test_precision": _pick_metric(
            final_test, "test_precision_macro", "test_precision", "macro_precision", "precision_macro", "Precision"
        ),
        "test_recall": _pick_metric(
            final_test, "test_recall_macro", "test_recall", "macro_recall", "recall_macro", "Recall"
        ),
        "test_f1": _pick_metric(
            final_test, "test_f1_macro", "test_f1", "macro_f1", "f1_macro", "f1_score", "F1"
        ),
        "test_roc_auc": _pick_metric(
            final_test, "test_roc_auc_ovr_macro", "test_roc_auc", "roc_auc_ovr", "roc_auc", "ROC-AUC"
        ),
        "best_params": tuning_cv.get("best_params") or view_block.get("best_params"),
        "feature_importance": view_block.get("feature_importance"),
    }


def _archived_cv(fold_rows, model_name, feature_set, stage):
    rows = [
        row for row in fold_rows
        if (row.get("Model"), row.get("Feature Set"), row.get("Stage")) ==
        (model_name, feature_set, stage)
    ]
    if len(rows) != N_SPLITS or {row.get("Fold") for row in rows} != set(range(1, N_SPLITS + 1)):
        return {}
    metrics = {}
    for column, prefix in (("Accuracy", "cv_accuracy"), ("F1", "cv_f1")):
        values = [row.get(column) for row in rows]
        if all(isinstance(value, (int, float)) and 0 <= value <= 1 for value in values):
            metrics[f"{prefix}_mean"] = round(fmean(values), 4)
            metrics[f"{prefix}_std"] = round(pstdev(values), 4)
    return metrics


def _read_visualizations():
    archive = _read_json_safe(COMPARISON_DIR / "holdout_visualizations.json") or {}
    dataset_hash = archive.get("provenance", {}).get("dataset_sha256")
    dataset_bytes = RAW_DATASET_PATH.read_bytes()
    # Git may check out the same CSV as LF on Linux or CRLF on Windows.
    # Accept only byte-identical content or those exact newline representations.
    # Keep rejecting any changed data rather than bypassing archive provenance.
    lf_bytes = dataset_bytes.replace(b"\r\n", b"\n")
    equivalent_hashes = {
        sha256(dataset_bytes).hexdigest(),
        sha256(lf_bytes).hexdigest(),
        sha256(lf_bytes.replace(b"\n", b"\r\n")).hexdigest(),
    }
    if dataset_hash not in equivalent_hashes:
        return {}
    return archive.get("models", {})


def _resolve_and_validate_dataset_binding(dataset_id: str | None) -> dict:
    """Bind results endpoints to the verified dataset and reject mismatched custom uploads."""
    resolved_id, path = resolve_dataset_path(dataset_id)
    if resolved_id != DEFAULT_DATASET_ID:
        raise ResultsValidationError(
            f"Precomputed model evaluation results are bound to '{DEFAULT_DATASET_ID}' "
            f"({RAW_DATASET_PATH.name}), not '{resolved_id}'."
        )
    return {"id": resolved_id, "name": path.name}


def _get_complete_model_metrics(model_name, feature_set, visualizations, fold_rows, configurations):
    raw = _read_json_safe(RESULTS_DIR / f"{model_name}_metrics.json")
    metrics = _extract_view_metrics(model_name, raw, feature_set) or {}
    chart = visualizations.get(model_name, {}).get(feature_set, {})
    archive_name = "SVM" if model_name == "svm" else MODEL_DISPLAY_NAMES[model_name]
    tuned = _archived_cv(fold_rows, archive_name, feature_set, "Optimized")
    initial = _archived_cv(fold_rows, archive_name, feature_set, "Initial")
    if not metrics and not chart and not tuned:
        return None

    for key, value in {**tuned, **chart.get("test_metrics", {})}.items():
        if metrics.get(key) is None:
            metrics[key] = value
    if metrics.get("best_params") is None:
        metrics["best_params"] = next((
            row.get("parameters") for row in configurations
            if (row.get("model"), row.get("feature_set"), row.get("stage")) ==
            (archive_name, feature_set, "Optimized")
        ), None)
    metrics["initial_cv"] = initial or None
    return metrics


def _evaluation_archives():
    return (
        _read_visualizations(),
        _load_csv_results(COMPARISON_DIR / "fold_results.csv"),
        _read_json_safe(COMPARISON_DIR / "model_configurations.json") or [],
    )


def get_all_results(dataset_id: str | None = None) -> dict:
    """Return all available model metric files and CSV summaries bound to the dataset."""
    dataset_meta = _resolve_and_validate_dataset_binding(dataset_id)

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
            if path.name == "holdout_visualizations.json":
                continue  # Curve points are served by the model detail endpoint.
            data = _read_json_safe(path)
            if data is not None:
                comparison_files[path.name] = data
        for path in sorted(COMPARISON_DIR.glob("*.csv")):
            rows = _load_csv_results(path)
            if rows:
                comparison_files[path.name] = rows

    return sanitize_for_json({
        "dataset": dataset_meta,
        "models": models_data,
        "csv_summaries": csv_summaries,
        "comparison_artifacts": comparison_files,
    })


def get_models_comparison(feature_set: str | None = None, dataset_id: str | None = None) -> dict:
    """Build a unified comparison table across all models; select best_model by CV Macro F1."""
    dataset_meta = _resolve_and_validate_dataset_binding(dataset_id)

    if feature_set and feature_set not in SUPPORTED_FEATURE_SETS:
        raise ResultsValidationError(f"Invalid feature_set '{feature_set}'. Choose from {SUPPORTED_FEATURE_SETS}.")

    target_sets = (feature_set,) if feature_set else SUPPORTED_FEATURE_SETS
    rows = []
    archives = _evaluation_archives()

    for model_name in SUPPORTED_MODELS:
        for fset in target_sets:
            metrics = _get_complete_model_metrics(model_name, fset, *archives)
            if metrics is not None:
                rows.append({
                    "model": model_name,
                    "display_name": MODEL_DISPLAY_NAMES.get(model_name, model_name),
                    "feature_set": fset,
                    "cv_accuracy_mean": metrics.get("cv_accuracy_mean"),
                    "cv_accuracy_std": metrics.get("cv_accuracy_std"),
                    "cv_f1_mean": metrics.get("cv_f1_mean"),
                    "cv_f1_std": metrics.get("cv_f1_std"),
                    "test_accuracy": metrics.get("test_accuracy"),
                    "test_precision": metrics.get("test_precision"),
                    "test_recall": metrics.get("test_recall"),
                    "test_f1": metrics.get("test_f1"),
                    "test_roc_auc": metrics.get("test_roc_auc"),
                })

    leaders = {}
    for view in target_sets:
        scored = [row for row in rows if row["feature_set"] == view and row["cv_f1_mean"] is not None]
        scored.sort(key=lambda row: -row["cv_f1_mean"])
        leaders[view] = [row for row in scored if row["cv_f1_mean"] == scored[0]["cv_f1_mean"]]
    cv_scored = [r for r in rows if r.get("cv_f1_mean") is not None]
    best_model = None
    if cv_scored:
        best_model = max(
            cv_scored,
            key=lambda r: (r.get("cv_f1_mean") or -1.0, r.get("cv_accuracy_mean") or -1.0),
        )

    return sanitize_for_json({
        "dataset": dataset_meta,
        "selection_criterion": "cv_f1_mean",
        "comparison": rows,
        "best_model": best_model,
        "leaders_by_feature_set": leaders,
        "approved_assessment": {"model": "svm", "feature_set": "reduced"},
        "total_entries": len(rows),
    })


def get_model_detail(model_name: str, feature_set: str, dataset_id: str | None = None) -> dict:
    """Return full metrics, confusion matrix, ROC curves, and feature importance for one model."""
    dataset_meta = _resolve_and_validate_dataset_binding(dataset_id)

    model_key = model_name.strip().lower()
    fset_key = feature_set.strip().lower()

    if model_key not in SUPPORTED_MODELS:
        raise ResultsValidationError(f"Unknown model '{model_name}'. Supported models: {list(SUPPORTED_MODELS)}")
    if fset_key not in SUPPORTED_FEATURE_SETS:
        raise ResultsValidationError(f"Unknown feature_set '{feature_set}'. Supported: {list(SUPPORTED_FEATURE_SETS)}")

    archives = _evaluation_archives()
    metrics = _get_complete_model_metrics(model_key, fset_key, *archives)
    model_path = _find_saved_model_path(model_key, fset_key)

    if metrics is None and model_path is None:
        raise ResultsNotFoundError(
            f"No saved results or model file found for '{model_key}' ({fset_key})."
        )

    chart = archives[0].get(model_key, {}).get(fset_key, {})
    feature_importance = chart.get("feature_importance")
    if chart and (model_key, fset_key) == ("svm", "reduced"):
        importance = _read_json_safe(COMPARISON_DIR / "svm_reduced_permutation_importance.json") or {}
        feature_importance = importance.get("feature_importance")

    clean_metrics = {
        k: v for k, v in (metrics or {}).items() if k != "feature_importance"
    }

    return sanitize_for_json({
        "dataset": dataset_meta,
        "model": model_key,
        "display_name": MODEL_DISPLAY_NAMES.get(model_key, model_key),
        "feature_set": fset_key,
        "metrics": clean_metrics,
        "evaluation_id": None,
        "split_id": None,
        "confusion_matrix": chart.get("confusion_matrix"),
        "roc_curves": chart.get("roc_curves"),
        "feature_importance": feature_importance,
        "model_saved": model_path is not None,
    })