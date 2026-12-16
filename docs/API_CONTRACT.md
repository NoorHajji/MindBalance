# Proposed API contract

**Status: proposal requiring team approval.** The endpoints and response shapes below describe the planned API. They do not represent a running service or measured results.

## Identifiers and feature validation

| Field | Proposed values |
|---|---|
| model | `naive_bayes`, `decision_tree`, `random_forest`, `xgboost`, `svm` |
| feature_set | `full` or `reduced` |
| class | `0` = Low (1–4), `1` = Moderate (5–6), `2` = High (7–10) |
| dataset_id | `students_social_media_addiction` for the original training source; a server-issued opaque ID for each accepted upload |

Feature names, ranges, and class definitions follow `backend/preprocessing.py`. The project’s class names are educational categories.

| Feature key | View | Type and constraints |
|---|---|---|
| Age | Both | Integer, 1–120 |
| Avg_Daily_Usage_Hours | Both | Finite number, 0–24 |
| Sleep_Hours_Per_Night | Both | Finite number, 0–24 |
| Gender | Both | String |
| Academic_Level | Both | String |
| Most_Used_Platform | Both | String |
| Mental_Health_Score | Full only | Finite number, 1–10 |
| Conflicts_Over_Social_Media | Full only | Nonnegative integer |
| Affects_Academic_Performance | Full only | String |
| Relationship_Status | Full only | String |

Require each feature key for the selected view. Accept explicit JSON null for a missing value only when the registered pipeline supports imputation. Trim categorical strings, reject blank or out-of-range supplied values, and leave unseen valid categories to the fitted encoder. Reject extra keys such as Student_ID, Country, Addicted_Score, Addiction_Level, and full name. Avoid silent type coercion at the API boundary. The public validation policy can be confirmed independently of the notebook’s data-cleaning behavior.

## Endpoint request and response shapes

Notation below lists JSON property names and types. Response bodies use JSON. All GET endpoints have no request body.

| Method and path | Request inputs | Success response |
|---|---|---|
| GET /api/health | None | 200 `{status: string}` |
| GET /api/models | None | 200 `{models: ModelVariant[]}` |
| POST /api/predict | JSON `{model: ModelId, feature_set: FeatureSet, features: object}` | 200 `{model, feature_set, dataset_id, class_id: integer, label: string, probabilities: Probability[]}` |
| GET /api/dataset | Optional query `dataset_id` | 200 `{dataset: Dataset}` |
| GET /api/dataset/statistics | Optional query `dataset_id` | 200 `{dataset_id, row_count: integer, missing_counts: object, numeric_summary: object, category_counts: object, target_distribution: object or null}` |
| POST /api/dataset/upload | Multipart form field `file`, containing one CSV | 201 `{dataset: Dataset, warnings: string[]}` |
| GET /api/results | Optional query `dataset_id` | 200 `{dataset_id, results: ResultSummary[]}` |
| GET /api/results/comparison | Optional query `dataset_id`; optional query `feature_set` | 200 `{dataset_id, groups: ComparisonGroup[]}` |
| GET /api/results/<model>/<feature_set> | Model and feature set path parameters; optional query `dataset_id` | 200 `{result: ResultDetail}` |

- **ModelVariant** has `model`, `feature_set`, `available: boolean`, and `dataset_id: string or null`. Only trusted, registered artifacts are eligible for prediction.
- **Probability** has `class_id: integer`, `label: string`, and `probability: number` in [0, 1]. Return all three entries in class ID order, map columns through the estimator’s class order, and expect the sum to be approximately 1.
- **Dataset** has `dataset_id: string`, `source: "original" or "upload"`, `display_name: string`, `row_count: integer`, and `columns: string[]`. Omit private filesystem paths. Missing query ID selects the original dataset.
- **Statistics objects** map column names to missing counts, to numeric summaries `{count, mean, median, std, min, max}`, or to category count maps, as applicable. Target distribution maps class ID to count when valid labeled data exists. Undefined summary values are null.
- **ResultSummary** includes `model`, `feature_set`, `dataset_id`, `evaluation_id: string`, `split_id: string`, `cv: object or null`, and `test: object or null`. CV fields are `accuracy_mean`, `accuracy_std`, `macro_f1_mean`, and `macro_f1_std`. Test fields are `accuracy`, `macro_precision`, `macro_recall`, `macro_f1`, and `macro_ovr_auc`. Unavailable numeric values are null.
- **ResultDetail** extends ResultSummary with `best_parameters: object or null`, `class_order: integer[]`, `confusion_matrix: integer[][] or null`, `roc: object[] or null`, and `feature_importance: object[] or null`. ROC entries contain `class_id`, `fpr: number[]`, `tpr: number[]`, and `auc: number`. Importance entries contain `feature: string`, `value: number`, and `method: string`.
- **ComparisonGroup** has `feature_set`, `split_id`, `entries: ResultSummary[]`, and `best_model: ModelId or null`. Group comparable artifacts using the same dataset, feature set, and evaluation split. Rank by mean training CV macro F1. Leave the winner null if results cannot support a comparison.

The upload endpoint accepts CSV only. Validate server-side size limits, encoding, a nonempty header, unique supported column names, and numeric values where applicable. Store files under generated names in `data/uploads/`. An upload may be explored under its own ID and does not replace the original training CSV or trigger model training. Return empty result lists for uploads with no matching evaluation. Detail requests without a matching artifact return 404. A result can be associated with an upload only if its recorded evaluation provenance identifies that upload.

## Error envelope

```json
{
  "error": {
    "code": "validation_error",
    "message": "One or more fields are invalid.",
    "details": [{"field": "features.Age", "message": "Expected an integer from 1 through 120."}]
  }
}
```

Use 400 for malformed request syntax, 404 for unknown resources or missing evaluation artifacts, 413 for an oversized upload, 415 for an unsupported upload media type, 422 for valid JSON or CSV with invalid fields, 503 for a temporarily unavailable registered model, and 500 for unexpected server errors. Use stable machine-readable codes. Keep traces and private paths out of client responses.
