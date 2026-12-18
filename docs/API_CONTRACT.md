# MindBalance API contract (implemented)

This document describes the current Flask implementation, mounted at /api. For local development the base URL is http://localhost:5000/api. React uses frontend/src/services/api.ts and its service adapters. The TypeScript shapes are frontend-facing and can differ from the wire format documented here. Mock mode is explicitly enabled only by VITE_USE_MOCK_API=true, and has its own fixtures. Network failures in real mode do not fall back to mocks.

## Common conventions

All routes below return JSON. GET requests have no body. Only the documented query parameters are used. JSON POST requests use Content-Type: application/json. Public prediction, model, dataset and evaluation routes do not require an account. Auth routes use a Flask session cookie. Methods not allowed return 405 with {"error":"Method not allowed."}, and unrecognized routes return 404 with {"error":"Endpoint not found."}. The application error format is generally {"error":"message"} with optional details (a string or array of strings). Validation uses 400 rather than 422. Unexpected internal exceptions return HTTP 500 with {"error":"An internal server error occurred. Please try again later.","request_id":"<unique identifier>"}. Server logs correlate the identifier with sanitized endpoint, exception type and code locations, without logging request bodies or exception messages. Clients should not rely on an undocumented error code. No dedicated 503 model-unavailable response exists.

## Models and feature validation

Supported identifiers: naive_bayes, decision_tree, random_forest, xgboost, svm. Feature sets: full and reduced. Both model and feature_set are case-normalized. SVM Reduced is the approved normal assessment model (results/comparison/selection.json and backend/config.py). The default request selects svm/reduced. Class IDs are 0 Low (score 1–4), 1 Moderate (5–6), 2 High (7–10). These are educational categories.

| Feature | Required view | Accepted value |
|---|---|---|
| Age | Both | Integer 1–120 |
| Avg_Daily_Usage_Hours | Both | Finite number 0–24 |
| Sleep_Hours_Per_Night | Both | Finite number 0–24 |
| Gender | Both | Nonempty string |
| Academic_Level | Both | Nonempty string |
| Most_Used_Platform | Both | Nonempty string |
| Mental_Health_Score | Full only | Finite number 1–10 |
| Conflicts_Over_Social_Media | Full only | Nonnegative integer |
| Affects_Academic_Performance | Full only | Nonempty string |
| Relationship_Status | Full only | Nonempty string |

All six Reduced or ten Full fields must be present and non-null. Empty or whitespace-only values are rejected. Numeric strings such as "20" are converted to numbers. Booleans, NaN, infinity, invalid ranges and fractional integer fields are rejected. Categorical values must be strings; preprocessing trims them and the fitted encoder ignores unseen categories (unknown values are not rejected solely for being unseen). Country, Student_ID, Addicted_Score, unrelated wellness fields and unexpected keys are rejected if not in the chosen schema. Legacy top-level metadata fullName/full_name is accepted and may be echoed; it is not a model feature. Normal assessment does not send a name. The verified training ages are 18–24; valid ages outside that range produce a frontend warning, not a backend rejection.

## GET /api/health

Purpose: service status and loaded model count. No parameters or authentication.
Request: GET /api/health

200 response:
~~~json
{"status":"ok","service":"MindBalance Prediction API","loaded_models_count":10}
~~~

## GET /api/models

Purpose: inventory of expected model families and their loaded variants. No parameters or authentication.
Request: GET /api/models

200 response example (models array shortened to one family):
~~~json
{"models":[{"id":"svm","name":"Support Vector Machine (SVM)","available":true,"variants":{"full":{"available":true,"artifact":"svm_full.joblib"},"reduced":{"available":true,"artifact":"svm_reduced.joblib"}}}],"total_loaded":10,"load_errors":{}}
~~~
Each expected model appears even if unavailable; variant artifact is null if not loaded. load_errors maps artifact filenames to generic load-error messages; internal paths and exception messages are excluded. Registry searches backend/models, models, saved_models and results in order.

## POST /api/predict

Purpose: inference using a saved pipeline. No query or session required. Body: inputs object containing the required fields above. Optional model (or legacy model_name), feature_set and legacy fullName/full_name. Legacy flat feature arguments instead of inputs are also accepted. Normal assessment explicitly sends svm/reduced.
Request example:
~~~json
{"model":"svm","feature_set":"reduced","inputs":{"Age":20,"Gender":"Female","Academic_Level":"Undergraduate","Avg_Daily_Usage_Hours":4,"Most_Used_Platform":"Instagram","Sleep_Hours_Per_Night":7}}
~~~
200 response example (observed prediction, formatted input arrays shown in full; recommendations illustrative of the actual rule-based output):
~~~json
{"model":"svm","feature_set":"reduced","class_id":2,"level":"High","modelName":"Support Vector Machine (SVM) (Reduced)","probabilities":[{"label":"Low","probability":0.1676},{"label":"Moderate","probability":0.29},{"label":"High","probability":0.5425}],"inputs":[{"label":"Age","value":"20 years"},{"label":"Average daily usage","value":"4 hours"},{"label":"Sleep hours","value":"7 hours"},{"label":"Gender","value":"Female"},{"label":"Academic level","value":"Undergraduate"},{"label":"Most used platform","value":"Instagram"}],"factors":[{"label":"Average daily usage","value":"4 hours"},{"label":"Sleep hours","value":"7 hours"}],"recommendations":["Maintain your current healthy daily screen-time boundaries.","Keep your consistent sleep schedule to support focus and recovery.","Use scheduled focus blocks with notifications silenced during study hours."]}
~~~
Probabilities are in class-label order, rounded to four decimals. Genuine one-hot or equal probability vectors are accepted. Scores are validated for finite values, bounds, unique known classes, and an approximately unit sum. Missing predict_proba or invalid scores return probabilities: null while preserving the actual predicted class. No artificial scores are returned. Factors are formatted submitted values, not feature importance. A top-level fullName is included only if supplied. The frontend adapts level to label and assigns probability class IDs.
400 malformed/missing JSON or validation failure, e.g. {"error":"Validation failed.","details":["Missing required feature fields: ['Age']"]}. 404 unknown or unloaded model ({"error":"Model not found."}). 500 unexpected failure uses the generic error envelope above.

## Dataset identifiers

The real original dataset ID is default. Missing or empty dataset_id also selects it. Filename students_social_media_addiction.csv is its display name, not the ID. Previously imported identifiers are actual stored CSV filenames; the backend verifies safe filenames and paths. The mock original ID students_social_media_addiction is translated by frontend datasetService.ts. Public uploads are disabled. Evaluation results belong only to default; a valid imported ID is rejected by results endpoints with 400, while nonexistent IDs return 404.

## GET /api/dataset

Purpose: metadata, schema, missing values and preview. Public. Optional dataset_id, preview_rows (integer, default 10, clamped to 1–50; invalid integer uses default).
Request: GET /api/dataset?dataset_id=default&preview_rows=1

200 response example (column arrays and preview shortened to illustrate structure):
~~~json
{"active_dataset":"default","available_datasets":[{"columns":13,"id":"default","name":"students_social_media_addiction.csv","rows":705,"source":"default"}],"categorical_columns":["Gender"],"column_names":["Student_ID","Age","Gender"],"columns":13,"missing_values_by_column":{"Age":0},"missing_values_total":0,"numeric_columns":["Student_ID","Age"],"preview":[{"Age":19}],"rows":705}
~~~
available_datasets entries include id/name/source/rows/columns, source default or uploaded. Preview contains original raw columns including dataset-only identifiers. 404 missing dataset; 500 unexpected dataset load failure uses the generic error envelope above.

## GET /api/dataset/statistics

Purpose: EDA statistics for selected dataset. Public; optional dataset_id.
Request: GET /api/dataset/statistics?dataset_id=default

200 observed example (nested maps/arrays shortened):
~~~json
{"categorical_distributions":{"Gender":[{"category":"Female","count":353}]},"class_balance":[{"count":100,"label":"Low","percentage":14.18}],"dataset_id":"default","missing_values":0,"numeric_summary":{"Age":{"max":24.0,"mean":20.66,"median":21.0,"min":18.0,"std":1.399}},"target_correlations":{"Age":-0.1664},"total_features":11,"total_samples":705}
~~~
class_balance uses valid scores, percentages rounded to two decimals. Numeric summaries include non-ID numeric columns with data, mean/median/std/min/max; categorical distributions return up to ten categories per column. target_correlations contains Pearson correlations with Addicted_Score excluding Student_ID and target itself. Empty summaries may be empty objects/arrays. total_features counts columns excluding Student_ID and Addicted_Score, not actual model inputs. 404 missing dataset; 500 unexpected statistics failure uses the generic error envelope above.

## POST /api/dataset/upload

Retired public route. No query, session or body required. Any request body, including multipart CSV, is ignored. Request: POST /api/dataset/upload.
410 response:
~~~json
{"error":"CSV uploads are disabled. Explore Data loads the project dataset."}
~~~
No upload or training is triggered.

## GET /api/results

Purpose: saved evaluation and comparison archives for the original dataset. Public; optional dataset_id.
Request: GET /api/results?dataset_id=default

200 shape (nested objects abbreviated to empty placeholders, actual contents depend on saved files):
~~~json
{"dataset":{"id":"default","name":"students_social_media_addiction.csv"},"models":{},"csv_summaries":{},"comparison_artifacts":{}}
~~~
models maps family ID to saved metric JSON; csv_summaries maps filename to row arrays; comparison_artifacts maps filenames to loaded JSON/CSV data (large holdout visualization archive excluded). Missing artifacts are omitted. 400 non-original dataset, 404 missing dataset, 500 unexpected results load failure uses the generic error envelope above.

## GET /api/results/comparison

Purpose: saved model comparison sorted/ranked using CV Macro F1, with separate approved assessment. Public; optional dataset_id and feature_set (full/reduced).
Request: GET /api/results/comparison?dataset_id=default&feature_set=reduced

200 abbreviated example (one row; same shape in best_model and leaders arrays):
~~~json
{"approved_assessment":{"feature_set":"reduced","model":"svm"},"best_model":{"cv_accuracy_mean":0.866,"cv_accuracy_std":0.0535,"cv_f1_mean":0.8362,"cv_f1_std":0.0708,"display_name":"Support Vector Machine (SVM)","feature_set":"reduced","model":"svm","test_accuracy":0.8632,"test_f1":0.8378,"test_precision":0.8543,"test_recall":0.824,"test_roc_auc":0.9742},"comparison":[{"cv_accuracy_mean":0.866,"cv_accuracy_std":0.0535,"cv_f1_mean":0.8362,"cv_f1_std":0.0708,"display_name":"Support Vector Machine (SVM)","feature_set":"reduced","model":"svm","test_accuracy":0.8632,"test_f1":0.8378,"test_precision":0.8543,"test_recall":0.824,"test_roc_auc":0.9742}],"dataset":{"id":"default","name":"students_social_media_addiction.csv"},"leaders_by_feature_set":{"reduced":[{"cv_accuracy_mean":0.866,"cv_accuracy_std":0.0535,"cv_f1_mean":0.8362,"cv_f1_std":0.0708,"display_name":"Support Vector Machine (SVM)","feature_set":"reduced","model":"svm","test_accuracy":0.8632,"test_f1":0.8378,"test_precision":0.8543,"test_recall":0.824,"test_roc_auc":0.9742}]},"selection_criterion":"cv_f1_mean","total_entries":5}
~~~
best_model is a complete comparison row or null, with CV accuracy used as tiebreaker; leaders_by_feature_set maps view to all tied CV-F1-leading rows. Both are distinct from the approved normal assessment. Missing metric values are null. 400 invalid feature_set or non-original dataset; 404 missing dataset; 500 unexpected comparison failure uses the generic error envelope above.

## GET /api/results/<model>/<feature_set>

Purpose: detailed saved metrics, chart data and model artifact availability. Public. Required path parameters model and feature_set; optional dataset_id.
Request: GET /api/results/svm/reduced?dataset_id=default

200 abbreviated example (ROC, importance and metrics can contain additional entries):
~~~json
{"confusion_matrix":{"labels":["Low","Moderate","High"],"matrix":[[24,5,1],[3,43,13],[0,7,116]]},"dataset":{"id":"default","name":"students_social_media_addiction.csv"},"display_name":"Support Vector Machine (SVM)","evaluation_id":null,"feature_importance":[{"feature":"Avg_Daily_Usage_Hours","importance":0.31797273497036127,"method":"permutation","std":0.025704855638706503}],"feature_set":"reduced","metrics":{"best_params":{"model__C":50,"model__class_weight":null,"model__gamma":"scale","model__kernel":"poly"},"cv_accuracy_mean":0.866,"cv_accuracy_std":0.0535,"cv_f1_mean":0.8362,"cv_f1_std":0.0708,"initial_cv":{"cv_accuracy_mean":0.848,"cv_accuracy_std":0.051,"cv_f1_mean":0.7903,"cv_f1_std":0.0729},"test_accuracy":0.8632,"test_f1":0.8378,"test_precision":0.8543,"test_recall":0.824,"test_roc_auc":0.9742},"model":"svm","model_saved":true,"roc_curves":{"curves":[{"auc":0.9879,"fpr":[0.0,0.0,0.0,0.011,0.011,0.0165,0.0165,0.0275,0.0275,0.0385,0.0385,0.0604,0.0659,0.0714,0.0769,0.1044,0.1154,0.1923,0.2033,0.2582,0.2692,0.2857,0.2967,0.3022,0.3187,0.3242,0.3352,0.3681,0.3791,0.4341,0.4451,0.4615,0.4725,0.5165,0.5275,0.5824,0.6044,0.6264,0.6484,1.0],"label":"Low","tpr":[0.0,0.0333,0.7,0.7,0.8,0.8,0.8333,0.8333,0.8667,0.8667,0.9,0.9,0.9333,0.9333,0.9667,0.9667,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0]}],"macro_auc":0.9742},"split_id":null}
~~~
Some ROC arrays are serialized as whitespace-separated strings, depending on the archive. Feature importance is saved global model-level information; method and std depend on artifact. Metrics may include CV/test measures, best_params and initial_cv; missing charts/metrics are null or omitted. split_id and evaluation_id currently null. Nonfinite result values become null. 400 unknown model/view or non-original dataset; 404 missing dataset or no matching artifact/results; 500 unexpected detail failure uses the generic error envelope above.

## Authentication

Unexpected authentication service failures use the same generic 500 response. Authentication is optional for general assessment and exploration. Flask stores user_id in a signed session cookie after successful registration/login; current config is HttpOnly, SameSite=Lax, with no explicit Secure flag. Cookie credentials are included by frontend fetch. CORS is restricted to configured loopback development origins with credential support. The server secret is configurable via environment; no secret is returned. Account records use SQLite with password hashing, with configurable database path. No personal assessment fields are stored by these endpoints.

### POST /api/auth/register

Purpose: create account and sign in. Public, no query. Required JSON email/password strings. Email trimmed/lowercased, valid pattern, max 254 characters; password 8–128 characters. Example request:
~~~json
{"email":"student@example.test","password":"example-password"}
~~~
201 example: {"user":{"id":1,"email":"student@example.test"}} plus session cookie. 400 malformed body, invalid email/password or duplicate email, e.g. {"error":"An account with this email already exists."}.

### POST /api/auth/login

Purpose: authenticate existing account and establish session. Public, no query. Required email/password strings. Email normalized; credentials checked against stored hash. Example request:
~~~json
{"email":"student@example.test","password":"example-password"}
~~~
200 example: {"user":{"id":1,"email":"student@example.test"}} plus session cookie. 400 malformed request. 401 {"error":"Email or password is incorrect."}.

### GET /api/auth/me

Purpose: current account. No query or body, optional session cookie.
Request: GET /api/auth/me
200 signed in: {"user":{"id":1,"email":"student@example.test"}}. 200 anonymous/stale session: {"user":null}. Invalid session is cleared.

### POST /api/auth/logout

Purpose: clear session. No query or body, optional cookie; works when already anonymous.
Request: POST /api/auth/logout
200 {"message":"You have been signed out."}

## Implementation and verification

Sources: backend/app.py, backend/config.py, backend/routes, backend/services, backend/preprocessing.py; frontend/src/services and frontend/src/types/api.ts are compatibility consumers. Existing backend/tests exercise auth, model inventory, prediction validation and default selection, dataset/statistics and disabled upload, result binding and saved artifact usage. The API examples are illustrative or abbreviated where stated; saved artifacts and current live responses are authoritative. No future API redesign, upload, runtime training or deployment configuration is implied.
