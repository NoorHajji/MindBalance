"""Model discovery, loading, caching, and metadata management."""

from pathlib import Path
import joblib
import logging

from backend.config import EXPECTED_MODELS, FEATURE_SETS, MODEL_SEARCH_DIRS


class ModelNotFoundError(KeyError):
    """Requested model variant is not loaded."""


class ModelRegistry:
    """Loads and manages trained sklearn pipelines (.joblib) across feature sets."""

    def __init__(self, search_dirs=None):
        self.search_dirs = [Path(d) for d in (search_dirs or MODEL_SEARCH_DIRS)]
        self._models = {}      # {(model_key, feature_set): loaded_pipeline}
        self._paths = {}       # {(model_key, feature_set): Path}
        self._load_errors = {} # {filename: error_message}
        self.reload()

    def reload(self):
        """Scan configured directories and load all <model>_<feature_set>.joblib artifacts."""
        self._models.clear()
        self._paths.clear()
        self._load_errors.clear()

        for directory in self.search_dirs:
            if not directory.exists():
                continue
            for file_path in sorted(directory.glob('*.joblib')):
                parsed = self._parse_filename(file_path.stem)
                if not parsed:
                    continue
                model_key, feature_set = parsed
                if (model_key, feature_set) in self._models:
                    continue
                try:
                    pipeline = joblib.load(file_path)
                    if not callable(getattr(pipeline, 'predict', None)):
                        raise ValueError('Artifact does not provide a prediction method.')
                    self._models[(model_key, feature_set)] = pipeline
                    self._paths[(model_key, feature_set)] = file_path
                except Exception as exc:
                    self._load_errors[file_path.name] = 'Model artifact could not be loaded.'
                    logging.getLogger(__name__).error(
                        'Model artifact load failed: %s (%s)', file_path.name, type(exc).__name__
                    )

    @staticmethod
    def _parse_filename(stem):
        for fset in FEATURE_SETS:
            suffix = f'_{fset}'
            if stem.endswith(suffix):
                model_key = stem[: -len(suffix)].lower()
                if model_key in EXPECTED_MODELS:
                    return model_key, fset
        return None

    def get_model(self, model_name, feature_set):
        """Return loaded pipeline for (model_name, feature_set) or raise KeyError."""
        key = (model_name.lower(), feature_set.lower())
        if key not in self._models:
            available = [f'{m} ({fs})' for (m, fs) in sorted(self._models.keys())]
            raise ModelNotFoundError(
                f"Model '{model_name}' with feature set '{feature_set}' is not loaded. "
                f'Available models: {available}'
            )
        return self._models[key]

    def list_models(self):
        """Return structured inventory of all expected and currently loaded models."""
        items = []
        for model_key in sorted(EXPECTED_MODELS):
            variants = {}
            for fset in FEATURE_SETS:
                loaded = (model_key, fset) in self._models
                variants[fset] = {
                    'available': loaded,
                    'artifact': self._paths[(model_key, fset)].name if loaded else None,
                }
            items.append({
                'id': model_key,
                'name': EXPECTED_MODELS[model_key],
                'available': any(v['available'] for v in variants.values()),
                'variants': variants,
            })
        return {
            'models': items,
            'total_loaded': len(self._models),
            'load_errors': self._load_errors,
        }


model_registry = ModelRegistry()
