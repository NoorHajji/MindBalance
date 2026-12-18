"""Dataset management, validation, upload handling, and EDA statistics."""

from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from uuid import uuid4
import numpy as np
import pandas as pd
from werkzeug.utils import secure_filename
from werkzeug.exceptions import RequestEntityTooLarge

from backend.config import MAX_DATASET_UPLOAD_BYTES

from backend.preprocessing import (
    CLASS_NAMES,
    DEFAULT_SCORE_BINS,
    FEATURE_SETS,
    TARGET_COLUMN,
    feature_columns,
    validate_features,
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RAW_DATASET_PATH = PROJECT_ROOT / "data" / "raw" / "students_social_media_addiction.csv"
UPLOADS_DIR = PROJECT_ROOT / "data" / "uploads"
DEFAULT_DATASET_ID = "default"
ALLOWED_EXTENSIONS = {".csv"}


class DatasetNotFoundError(FileNotFoundError):
    """The requested dataset is unavailable."""


def _ensure_uploads_dir() -> Path:
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    return UPLOADS_DIR


def _is_allowed_csv(filename: str) -> bool:
    return Path(filename).suffix.lower() in ALLOWED_EXTENSIONS


def _upload_display_name(dataset_id: str) -> str:
    return re.sub(r"^[a-f0-9]{32}--", "", dataset_id)


def list_datasets() -> list[dict]:
    """Return metadata for the default dataset and all uploaded CSV datasets."""
    datasets = []

    if RAW_DATASET_PATH.exists():
        df_default = pd.read_csv(RAW_DATASET_PATH)
        datasets.append({
            "id": DEFAULT_DATASET_ID,
            "name": RAW_DATASET_PATH.name,
            "source": "default",
            "rows": int(len(df_default)),
            "columns": int(df_default.shape[1]),
        })

    _ensure_uploads_dir()
    for csv_path in sorted(UPLOADS_DIR.glob("*.csv")):
        try:
            df_up = pd.read_csv(csv_path)
            datasets.append({
                "id": csv_path.name,
                "name": _upload_display_name(csv_path.name),
                "source": "uploaded",
                "rows": int(len(df_up)),
                "columns": int(df_up.shape[1]),
            })
        except Exception:
            continue

    return datasets


def resolve_dataset_path(dataset_id: str | None = None) -> tuple[str, Path]:
    """Resolve a dataset ID ('default' or uploaded filename) to a verified file path."""
    if not dataset_id or dataset_id == DEFAULT_DATASET_ID:
        if not RAW_DATASET_PATH.exists():
            raise DatasetNotFoundError("Default dataset not found.")
        return DEFAULT_DATASET_ID, RAW_DATASET_PATH

    filename = secure_filename(dataset_id)
    directory = _ensure_uploads_dir().resolve()
    candidate = directory / filename
    if (filename != dataset_id or not _is_allowed_csv(filename)
            or not candidate.is_file() or candidate.resolve().parent != directory):
        raise DatasetNotFoundError("Dataset not found.")
    return filename, candidate


def load_dataset(dataset_id: str | None = None) -> tuple[str, pd.DataFrame]:
    """Load the requested dataset as a pandas DataFrame."""
    resolved_id, path = resolve_dataset_path(dataset_id)
    df = pd.read_csv(path)
    df.columns = [col.strip() for col in df.columns]
    return resolved_id, df


def get_dataset_info(dataset_id: str | None = None, preview_rows: int = 10) -> dict:
    """Return dataset overview, schema, missing value summary, and row preview."""
    resolved_id, df = load_dataset(dataset_id)
    preview_rows = max(1, min(int(preview_rows), 50))

    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = [col for col in df.columns if col not in numeric_cols]
    missing_by_col = {col: int(cnt) for col, cnt in df.isna().sum().items()}

    preview_df = df.head(preview_rows).replace({np.nan: None})

    return {
        "active_dataset": resolved_id,
        "available_datasets": list_datasets(),
        "rows": int(len(df)),
        "columns": int(df.shape[1]),
        "column_names": df.columns.tolist(),
        "numeric_columns": numeric_cols,
        "categorical_columns": categorical_cols,
        "missing_values_total": int(df.isna().sum().sum()),
        "missing_values_by_column": missing_by_col,
        "preview": preview_df.to_dict(orient="records"),
    }


def get_dataset_statistics(dataset_id: str | None = None) -> dict:
    """Compute EDA statistics, class balance, distributions, and target correlations."""
    resolved_id, df = load_dataset(dataset_id)

    total_samples = int(len(df))
    missing_total = int(df.isna().sum().sum())
    feature_cols = [col for col in df.columns if col not in {"Student_ID", TARGET_COLUMN}]

    # Class balance using project bins (Low: 1-4, Moderate: 5-6, High: 7-10)
    class_balance = []
    if TARGET_COLUMN in df.columns:
        scores = pd.to_numeric(df[TARGET_COLUMN], errors="coerce")
        levels = pd.cut(scores, bins=DEFAULT_SCORE_BINS, labels=list(CLASS_NAMES.values()))
        counts = levels.value_counts()
        valid_total = int(counts.sum()) or 1
        for label in CLASS_NAMES.values():
            count = int(counts.get(label, 0))
            class_balance.append({
                "label": label,
                "count": count,
                "percentage": round((count / valid_total) * 100, 2),
            })

    # Numeric feature summary
    numeric_summary = {}
    for col in df.select_dtypes(include=[np.number]).columns:
        if col == "Student_ID":
            continue
        series = df[col].dropna()
        if series.empty:
            continue
        numeric_summary[col] = {
            "mean": round(float(series.mean()), 3),
            "median": round(float(series.median()), 3),
            "std": round(float(series.std()), 3) if len(series) > 1 else 0.0,
            "min": round(float(series.min()), 3),
            "max": round(float(series.max()), 3),
        }

    # Categorical distributions (top 10 categories per column)
    categorical_distributions = {}
    for col in df.select_dtypes(exclude=[np.number]).columns:
        vc = df[col].fillna("Missing").astype(str).value_counts().head(10)
        categorical_distributions[col] = [
            {"category": str(k), "count": int(v)} for k, v in vc.items()
        ]

    # Pearson correlations with Addicted_Score
    correlations = {}
    if TARGET_COLUMN in df.columns:
        num_df = df.select_dtypes(include=[np.number]).drop(columns=["Student_ID"], errors="ignore")
        if TARGET_COLUMN in num_df.columns:
            corr_series = num_df.corr()[TARGET_COLUMN].drop(TARGET_COLUMN, errors="ignore").dropna()
            correlations = {
                col: round(float(val), 4)
                for col, val in corr_series.sort_values(key=np.abs, ascending=False).items()
            }

    return {
        "dataset_id": resolved_id,
        "total_samples": total_samples,
        "total_features": len(feature_cols),
        "missing_values": missing_total,
        "class_balance": class_balance,
        "numeric_summary": numeric_summary,
        "categorical_distributions": categorical_distributions,
        "target_correlations": correlations,
    }


def save_uploaded_dataset(file_storage, max_bytes=MAX_DATASET_UPLOAD_BYTES) -> dict:
    """Validate an uploaded CSV file, save it to data/uploads/, and return its summary."""
    if file_storage is None or not getattr(file_storage, "filename", ""):
        raise ValueError("No CSV file was provided.")

    filename = secure_filename(file_storage.filename)
    if not filename or not _is_allowed_csv(filename):
        raise ValueError("Only .csv files are supported.")

    directory = _ensure_uploads_dir()
    filename = f"{Path(filename).stem[:180]}{Path(filename).suffix}"
    dataset_id = f"{uuid4().hex}--{filename}"
    save_path = directory / dataset_id
    temp_path = None
    try:
        with NamedTemporaryFile(dir=directory, suffix=".part", delete=False) as staged:
            temp_path = Path(staged.name)
            remaining = max_bytes
            while chunk := file_storage.stream.read(64 * 1024):
                remaining -= len(chunk)
                if remaining < 0:
                    raise RequestEntityTooLarge()
                staged.write(chunk)
        try:
            df = pd.read_csv(temp_path)
        except (pd.errors.ParserError, UnicodeDecodeError) as exc:
            raise ValueError("Could not parse the uploaded CSV.") from exc
        df.columns = [col.strip() for col in df.columns]
        if not isinstance(df.index, pd.RangeIndex):
            raise ValueError("CSV rows contain more values than the header.")
        if df.empty:
            raise ValueError("Uploaded CSV file is empty.")

        # Ensure at least the reduced feature set columns are present
        num_req, cat_req = feature_columns("reduced")
        required_cols = set(num_req + cat_req)
        missing_cols = sorted(required_cols - set(df.columns))
        if missing_cols:
            raise ValueError(f"Missing required columns: {missing_cols}")

        # Validate feature values without fitting
        validated = validate_features(df, feature_set="reduced")
        invalid = [
            column for column in validated
            if (df[column].notna() & validated[column].isna()).any()
        ]
        if invalid:
            raise ValueError(f"Invalid values in required columns: {invalid}")
        temp_path.replace(save_path)
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)

    return {
        "message": "Dataset uploaded and validated successfully.",
        "dataset": {
            "id": dataset_id,
            "name": filename,
            "source": "uploaded",
            "rows": int(len(df)),
            "columns": int(df.shape[1]),
        },
        "info": get_dataset_info(dataset_id),
    }