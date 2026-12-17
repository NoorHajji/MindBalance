# Archived evaluation and CSV uploads

## Evaluation reads

The results API reads the original dataset evaluation archives. It does not load, fit, or score estimators at request time. The existing model-specific holdout and tuned metrics take precedence. Missing CV fields are supplied from complete five-fold groups in the comparison archive, matched on model, feature set, and stage. Standard deviations are population standard deviations. Missing hyperparameters use the matching optimized configuration. Historical evaluation and split IDs are unknown and remain null.

The holdout visualization archive freezes the confusion matrices, ROC points, and native importance previously produced by inference on the shared 212-record holdout. Its provenance records the source CSV hash and test-position digest. The API rejects uploaded dataset IDs for evaluation. It reports CV leaders in each feature set, including ties at the published precision. The existing comparison field remains for compatibility. SVM Reduced remains the approved assessment pipeline.

## SVM Reduced permutation importance

The analysis loaded backend/models/svm_reduced.joblib from the same model registry used for prediction. The pipeline's original input schema and class IDs matched the approved selection. The shared split yielded 493 training rows and 212 holdout rows without response-group overlap. The saved model reproduced the approved holdout accuracy and macro F1 before any permutations.

For each of the six raw input columns, the calculation shuffled only that column and measured the change in macro F1 over 20 repeats using seed 42. The artifact records the mean and standard deviation, retaining signed values. The model and holdout are identified by hashes. This is a post-hoc global explanation on the previously observed holdout. It cannot establish causation or explain an individual prediction. It did not inform pipeline selection, feature selection, tuning, or changes to scores.

## Dataset selection and legacy imports

Explore Data automatically loads the bundled project CSV by default. The public Flask upload route returns HTTP 410 without parsing multipart data. The mock handler also returns HTTP 410. The original dataset and its EDA statistics continue to come from the dataset read endpoints.

The internal import helper retains its UUID filenames, configurable size argument, validation, and cleanup. No public route calls it. Existing safe legacy datasets remain readable through their IDs and cannot inherit original evaluation results. Existing files are kept in server storage. The application has no per-user access controls, automatic expiry, or self-service deletion for those files. Review that storage before deployment if it contains private data.
