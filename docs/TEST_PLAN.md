# Planned tests

These cases are planned. Execution results will be recorded once implementation begins.

| Area | Planned cases |
|---|---|
| Health and model catalog | Confirm health response shape. Check each model and feature-set identifier, availability flags, and missing or unreadable artifacts. |
| Prediction | Exercise each available feature set. Reject unsupported identifiers, malformed JSON, missing fields, unknown keys, out-of-range values, noninteger counts, and non-finite numbers. Verify probability order, sum within floating-point tolerance, and agreement with the model class mapping. |
| Dataset and uploads | Verify the default training-source identity, uploaded dataset isolation, CSV parsing and header validation, size limits, path traversal protection, and statistics of the selected dataset. |
| Evaluation | Verify consistent class order, matrix and ROC dimensions, unavailable artifacts, and distinct Full and Reduced views. Reject attempts to relabel training-source results with an upload ID. |
| Comparison | Verify dataset and split provenance, rank comparable models by mean CV macro F1 within each feature set, and mark missing metrics as null. |
| Frontend | After integration, test pending, success, empty, and error states with fixtures, then verify actual responses and absence of demo results in live mode. |
