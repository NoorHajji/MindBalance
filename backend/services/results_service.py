"""Model evaluation results loader, comparison builder, and visualization data service."""

from functools import lru_cache
import json
import math
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.metrics import (
    auc,
    confusion_matrix,
    roc_auc_score,
    roc_curve,
)
from sklearn.preprocessing import label_binarize

from backend.preprocessing import CLASS_NAMES, prepare_shared_data, shared_partition
from backend.services.dataset_service import DEFAULT_DATASET_ID, resolve_dataset_path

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
    for directory in MODELS_DIRS:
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

    baseline_cv = view_block.get("baseline_cv", view_block.get("cv", {}))
    tuning_cv = view_block.get("tuning_cv", view_block.get("tuning", {}))
    final_test = view_block.get("final_test", view_block.get("test", view_block))

    cv_acc_mean = _pick_metric(
        tuning_cv, "tuned_cv_accuracy_mean", "cv_accuracy_mean", "accuracy_mean"
    )
    if cv_acc_mean is None:
        cv_acc_mean = _pick_metric(baseline_cv, "cv_accuracy_mean", "accuracy_mean")
    if cv_acc_mean is None:
        cv_acc_mean = _pick_metric(
            view_block, "cv_accuracy", "CV Accuracy"
        )

    cv_acc_std = _pick_metric(
        tuning_cv, "tuned_cv_accuracy_std", "cv_accuracy_std", "accuracy_std"
    ) or _pick_metric(baseline_cv, "cv_accuracy_std", "accuracy_std")

    cv_f1_mean = _pick_metric(
        tuning_cv, "tuned_cv_f1_macro_mean", "cv_f1_macro_mean", "cv_macro_f1", "cv_f1_mean", "f1_mean"
    )
    if cv_f1_mean is None:
        cv_f1_mean = _pick_metric(baseline_cv, "cv_f1_macro_mean", "cv_macro_f1", "cv_f1_mean", "f1_mean")
    if cv_f1_mean is None:
        cv_f1_mean = _pick_metric(
            view_block, "cv_macro_f1", "cv_f1", "CV F1"
        )

    cv_f1_std = _pick_metric(
        tuning_cv, "tuned_cv_f1_macro_std", "cv_f1_macro_std", "cv_f1_std", "f1_std"
    ) or _pick_metric(baseline_cv, "cv_f1_macro_std", "cv_f1_std", "f1_std") or _pick_metric(
        view_block, "CV F1 Std", "cv_f1_std"
    )

    return {
        "cv_accuracy_mean": cv_acc_mean,
        "cv_accuracy_std": cv_acc_std,
        "cv_f1_mean": cv_f1_mean,
        "cv_f1_std": cv_f1_std,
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
        "cv_sources": {},
        "derived_cv_fields": [],
        "cv_std_convention": "population (ddof=0)",
    }


def _load_decision_tree_metrics(feature_set: str) -> dict | None:
    raw_json = _read_json_safe(RESULTS_DIR / "decision_tree_metrics.json")
    if raw_json is not None:
        metrics = _extract_view_metrics("decision_tree", raw_json, feature_set)
        if metrics is not None:
            return metrics
    rows = _load_csv_results(RESULTS_DIR / "decision_tree_results.csv")
    if not rows:
        return None

    matched = [
        r for r in rows
        if str(r.get("Feature Set", "")).strip().lower() == feature_set
    ]
    if not matched:
        return None

    chosen = next(
        (r for r in matched if "optimized" in str(r.get("Model", "")).lower()),
        matched[-1],
    )
    return {
        "cv_accuracy_mean": _pick_metric(chosen, "CV Accuracy"),
        "cv_accuracy_std": None,
        "cv_f1_mean": _pick_metric(chosen, "CV F1"),
        "cv_f1_std": _pick_metric(chosen, "CV F1 Std"),
        "test_accuracy": None,
        "test_precision": None,
        "test_recall": None,
        "test_f1": None,
        "test_roc_auc": None,
        "best_params": None,
        "feature_importance": None,
        "cv_sources": {},
        "derived_cv_fields": [],
        "cv_std_convention": "population (ddof=0)",
    }


def _enrich_xgboost_cv(metrics: dict, feature_set: str) -> dict:
    rows = _load_csv_results(RESULTS_DIR / "xgboost_cv_results.csv")
    for r in rows:
        fset = str(r.get("Feature Set", r.get("feature_set", ""))).strip().lower()
        if fset == feature_set:
            if metrics.get("cv_accuracy_mean") is None:
                metrics["cv_accuracy_mean"] = _pick_metric(r, "CV Accuracy", "cv_accuracy_mean", "cv_accuracy")
            if metrics.get("cv_accuracy_std") is None:
                metrics["cv_accuracy_std"] = _pick_metric(r, "CV Accuracy Std", "cv_accuracy_std")
            if metrics.get("cv_f1_mean") is None:
                metrics["cv_f1_mean"] = _pick_metric(r, "CV F1", "CV Macro F1", "cv_f1_macro_mean", "cv_f1_mean", "cv_f1")
            if metrics.get("cv_f1_std") is None:
                metrics["cv_f1_std"] = _pick_metric(r, "CV F1 Std", "cv_f1_macro_std", "cv_f1_std")
    return metrics


def _unwrap_pipeline_parts(loaded_obj):
    """Extract (pipeline, preprocessor, estimator) from Pipeline, GridSearchCV, or raw estimator."""
    obj = getattr(loaded_obj, "best_estimator_", loaded_obj)
    if hasattr(obj, "named_steps") and obj.steps:
        estimator = obj.steps[-1][1]
        preprocessor = obj.named_steps.get("preprocessor")
        if preprocessor is None and len(obj.steps) > 1:
            preprocessor = obj.steps[0][1]
        return obj, preprocessor, estimator
    return obj, None, obj


@lru_cache(maxsize=16)
def _compute_model_eval_and_cv(model_name: str, feature_set: str) -> dict:
    """Use saved pipelines for holdout visualizations and post-hoc importance only."""
    empty_payload = {
        "test_metrics": {},
        "confusion_matrix": None,
        "roc_curves": None,
        "feature_importance": None,
    }
    model_path = _find_saved_model_path(model_name, feature_set)
    if model_path is None or not RAW_DATASET_PATH.exists():
        return empty_payload

    try:
        loaded_obj = joblib.load(model_path)
    except Exception:
        return empty_payload

    pipeline, preprocessor, estimator = _unwrap_pipeline_parts(loaded_obj)

    df = pd.read_csv(RAW_DATASET_PATH)
    features, y, groups = prepare_shared_data(df)
    _, test_idx, _ = shared_partition(y, groups)

    X_test = features[feature_set].iloc[test_idx]
    y_test = y.iloc[test_idx]
    class_labels = [CLASS_NAMES[i] for i in sorted(CLASS_NAMES)]

    y_pred = pipeline.predict(X_test)
    test_metrics = {}

    cm = confusion_matrix(y_test, y_pred, labels=sorted(CLASS_NAMES))
    cm_payload = {"labels": class_labels, "matrix": cm.tolist()}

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
        macro_auc = float(roc_auc_score(y_test, y_proba, multi_class="ovr", average="macro"))
        roc_payload = {"macro_auc": round(macro_auc, 4), "curves": curves}

    importance_payload = None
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

    importance_method = None
    if importances is not None and len(importances) == len(feature_names):
        importance_method = "saved_pipeline_feature_importance"
        importance_payload = sorted(
            [
                {"feature": str(name), "importance": round(float(score), 5)}
                for name, score in zip(feature_names, importances)
            ],
            key=lambda item: item["importance"],
            reverse=True,
        )
    elif model_name == "svm" and feature_set == "reduced":
        perm = permutation_importance(
            pipeline, X_test, y_test, scoring="f1_macro", n_repeats=15,
            random_state=42, n_jobs=-1,
        )
        importance_method = "permutation_f1_macro_decrease_on_previously_examined_holdout"
        importance_payload = sorted([
            {"feature": str(name), "importance": round(float(value), 7)}
            for name, value in zip(X_test.columns, perm.importances_mean)
        ], key=lambda item: item["importance"], reverse=True)

    return sanitize_for_json({
        "test_metrics": test_metrics,
        "confusion_matrix": cm_payload,
        "roc_curves": roc_payload,
        "feature_importance": importance_payload,
        "feature_importance_method": importance_method,
        "holdout_previously_examined": True,
        "holdout_note": "Post-hoc importance uses the original saved holdout, which was previously examined during model evaluation.",
    })


def _fold_cv_summary(model_name: str, feature_set: str) -> dict:
    """Derive missing summaries only from all five saved optimized fold rows."""
    rows = _load_csv_results(COMPARISON_DIR / "fold_results.csv")
    matched = [row for row in rows
        if str(row.get("Model", "")).strip().lower() == MODEL_DISPLAY_NAMES[model_name].lower()
        and str(row.get("Feature Set", "")).strip().lower() == feature_set
        and str(row.get("Stage", "")).strip().lower() == "optimized"]
    if len(matched) != 5:
        return {}
    try:
        folds = {int(row["Fold"]) for row in matched}
        if folds != {1, 2, 3, 4, 5}:
            return {}
        values = {key: np.asarray([float(row[column]) for row in matched], dtype=float)
                  for key, column in (("accuracy", "Accuracy"), ("f1", "F1"))}
        if any(not np.isfinite(array).all() for array in values.values()):
            return {}
        return {
            "cv_accuracy_mean": round(float(values["accuracy"].mean()), 4),
            "cv_accuracy_std": round(float(values["accuracy"].std(ddof=0)), 4),
            "cv_f1_mean": round(float(values["f1"].mean()), 4),
            "cv_f1_std": round(float(values["f1"].std(ddof=0)), 4),
        }
    except (KeyError, TypeError, ValueError):
        return {}


def _resolve_and_validate_dataset_binding(dataset_id: str | None) -> dict:
    """Bind precomputed evaluations to the verified original project dataset."""
    resolved_id, path = resolve_dataset_path(dataset_id)
    if resolved_id != DEFAULT_DATASET_ID:
        raise ValueError(
            f"Precomputed model evaluation results are bound to '{DEFAULT_DATASET_ID}' "
            f"({RAW_DATASET_PATH.name}), not '{resolved_id}'."
        )
    return {"id": resolved_id, "name": path.name}


def _get_complete_model_metrics(model_name: str, feature_set: str) -> dict | None:
    """Load saved metrics; derive missing CV summaries only from saved fold records."""
    metrics = None
    if model_name == "decision_tree":
        metrics = _load_decision_tree_metrics(feature_set)
    else:
        raw_json = _read_json_safe(RESULTS_DIR / f"{model_name}_metrics.json")
        if raw_json is not None:
            metrics = _extract_view_metrics(model_name, raw_json, feature_set)
            if model_name == "xgboost" and metrics is not None:
                metrics = _enrich_xgboost_cv(metrics, feature_set)

    model_path = _find_saved_model_path(model_name, feature_set)
    if metrics is None and model_path is None:
        return None
    if metrics is None:
        metrics = {}

    metrics.setdefault("cv_sources", {})
    metrics.setdefault("derived_cv_fields", [])
    metrics.setdefault("cv_std_convention", "population (ddof=0)")
    saved_metrics = dict(metrics)
    fold_metrics = _fold_cv_summary(model_name, feature_set)
    for key, val in fold_metrics.items():
        if metrics.get(key) is None:
            metrics[key] = val
            metrics["cv_sources"][key] = "derived from results/comparison/fold_results.csv (Optimized, five folds; population SD ddof=0)"
            metrics["derived_cv_fields"].append(key)
        elif saved_metrics[key] is not None:
            metrics["cv_sources"].setdefault(key, "saved evaluation metrics")

    return metrics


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
        raise ValueError(f"Invalid feature_set '{feature_set}'. Choose from {SUPPORTED_FEATURE_SETS}.")

    target_sets = (feature_set,) if feature_set else SUPPORTED_FEATURE_SETS
    rows = []

    for model_name in SUPPORTED_MODELS:
        for fset in target_sets:
            metrics = _get_complete_model_metrics(model_name, fset)
            if metrics is not None:
                rows.append({
                    "model": model_name,
                    "display_name": MODEL_DISPLAY_NAMES.get(model_name, model_name),
                    "feature_set": fset,
                    "cv_accuracy_mean": metrics.get("cv_accuracy_mean"),
                    "cv_accuracy_std": metrics.get("cv_accuracy_std"),
                    "cv_f1_mean": metrics.get("cv_f1_mean"),
                    "cv_f1_std": metrics.get("cv_f1_std"),
                    "cv_sources": metrics.get("cv_sources", {}),
                    "derived_cv_fields": metrics.get("derived_cv_fields", []),
                    "cv_std_convention": metrics.get("cv_std_convention", "population (ddof=0)"),
                    "test_accuracy": metrics.get("test_accuracy"),
                    "test_precision": metrics.get("test_precision"),
                    "test_recall": metrics.get("test_recall"),
                    "test_f1": metrics.get("test_f1"),
                    "test_roc_auc": metrics.get("test_roc_auc"),
                })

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
        "total_entries": len(rows),
    })


def get_model_detail(model_name: str, feature_set: str, dataset_id: str | None = None) -> dict:
    """Return full metrics, confusion matrix, ROC curves, and feature importance for one model."""
    dataset_meta = _resolve_and_validate_dataset_binding(dataset_id)

    model_key = model_name.strip().lower()
    fset_key = feature_set.strip().lower()

    if model_key not in SUPPORTED_MODELS:
        raise ValueError(f"Unknown model '{model_name}'. Supported models: {list(SUPPORTED_MODELS)}")
    if fset_key not in SUPPORTED_FEATURE_SETS:
        raise ValueError(f"Unknown feature_set '{feature_set}'. Supported: {list(SUPPORTED_FEATURE_SETS)}")

    metrics = _get_complete_model_metrics(model_key, fset_key)
    model_path = _find_saved_model_path(model_key, fset_key)

    if metrics is None and model_path is None:
        raise FileNotFoundError(
            f"No saved results or model file found for '{model_key}' ({fset_key})."
        )

    computed = _compute_model_eval_and_cv(model_key, fset_key)
    feature_importance = metrics.get("feature_importance") if metrics else None
    if feature_importance is None:
        feature_importance = computed["feature_importance"]

    clean_metrics = {
        k: v for k, v in (metrics or {}).items() if k != "feature_importance"
    }

    return sanitize_for_json({
        "dataset": dataset_meta,
        "model": model_key,
        "display_name": MODEL_DISPLAY_NAMES.get(model_key, model_key),
        "feature_set": fset_key,
        "metrics": clean_metrics,
        "confusion_matrix": computed["confusion_matrix"],
        "roc_curves": computed["roc_curves"],
        "feature_importance": feature_importance,
        "feature_importance_method": computed.get("feature_importance_method"),
        "holdout_previously_examined": computed.get("holdout_previously_examined", True),
        "holdout_note": computed.get("holdout_note"),
        "model_saved": model_path is not None,
    })
