# API contract (implemented)

The Flask service is mounted at `/api`. Dataset routes serve the project's original CSV only. Model inventory and prediction use the ten saved model pipelines. Results endpoints never fit or cross-validate a model.

## Identifiers and validation

| Identifier | Values |
|---|---|
| `model` | `naive_bayes`, `decision_tree`, `random_forest`, `xgboost`, `svm` |
| `feature_set` | `full`, `reduced` |
| class ID | `0` Low (score 1–4), `1` Moderate (5–6), `2` High (7–10) |
| `dataset_id` | `default` for the original project dataset |

Prediction input fields/ranges follow `backend/preprocessing.py`: Age integer 1–120; daily use and sleep finite values 0–24; mental health score 1–10; conflict count a nonnegative integer; categorical fields nonblank strings. Full-only inputs are `Mental_Health_Score`, `Conflicts_Over_Social_Media`, `Affects_Academic_Performance`, and `Relationship_Status`. Reduced inputs are `Age`, `Avg_Daily_Usage_Hours`, `Sleep_Hours_Per_Night`, `Gender`, `Academic_Level`, and `Most_Used_Platform`. Extra fields are rejected by request validation. Missing/invalid feature values follow the shared preprocessing validation and fitted pipeline imputation behavior.

## Endpoints

| Method and path | Behavior |
|---|---|
| `GET /api/health` | API status and loaded pipeline count. |
| `GET /api/models` | Five model families and Full/Reduced availability (ten variants expected). |
| `POST /api/predict` | Predict with an available saved pipeline; accepts model, feature_set, and features. Default approved assessment is SVM Reduced. |
| `GET /api/dataset?dataset_id=default` | Original dataset metadata, available selection, and preview. |
| `GET /api/dataset/statistics?dataset_id=default` | EDA summaries for the original dataset. |
| `GET /api/results` | Saved model metric files and comparison CSV/JSON artifacts. |
| `GET /api/results/comparison` | Unified Full/Reduced comparison from stored evaluation metrics and verified fold CSV rows. |
| `GET /api/results/<model>/<feature_set>` | Saved metrics and pipeline availability with holdout confusion matrix, ROC, and importance where available. |

`POST /api/dataset/upload` is intentionally not implemented: the rubric accepts upload **or** select, and this application selects the supplied project dataset. The source CSV remains in `data/raw/`.

Comparison summaries preserve values from saved model metrics. A missing CV value is derived only from five unique `Optimized` fold rows in `results/comparison/fold_results.csv`; otherwise it is null. Derived summaries are identified in `cv_sources`/`derived_cv_fields`. Standard deviations use population SD (`ddof=0`), consistent with scikit-learn CV score aggregation. They are summaries of saved fold results, not new evaluations. Missing test metrics remain null.

The results endpoint does not call `fit`, `clone`, or cross-validation. Confusion matrix and ROC data are inference-only from the existing fitted pipeline and original holdout. SVM Reduced permutation importance uses 15 repeats, macro-F1 scoring, and the original holdout without fitting. The holdout was previously examined; this importance is post-hoc and is not an independent validation result. If no source values or saved estimator importance exist, the API returns null rather than generating placeholder values.

Errors return an HTTP status and an `error` message. Typical statuses are 400 for invalid identifiers/input, 404 for unavailable dataset/artifact, 405 for unsupported methods (including CSV upload), and 500 for unexpected server errors.
