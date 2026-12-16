import type { ResultDetail } from "../types/api";

// Frontend fixtures with mock evaluation and split identifiers.
export const mockResults: ResultDetail[] = [
  {
    model: "xgboost",
    feature_set: "full",
    dataset_id: "students_social_media_addiction",
    evaluation_id: "mock_xgboost_full",
    split_id: "mock_shared_split",
    cv: {
      accuracy_mean: 0.9959,
      accuracy_std: 0.0050,
      macro_f1_mean: 0.9928,
      macro_f1_std: 0.0088,
    },
    test: {
      accuracy: 0.9811,
      macro_precision: 0.9745,
      macro_recall: 0.9665,
      macro_f1: 0.9704,
      macro_ovr_auc: 0.990,
    },
    best_parameters: {
      n_estimators: 300,
      max_depth: 2,
      learning_rate: 0.05,
    },
    class_order: [0, 1, 2],
    confusion_matrix: [
      [28, 2, 0],
      [1, 57, 1],
      [0, 0, 123],
    ],
    roc: null,
    feature_importance: null,
  },
  {
    model: "xgboost",
    feature_set: "reduced",
    dataset_id: "students_social_media_addiction",
    evaluation_id: "mock_xgboost_reduced",
    split_id: "mock_shared_split",
    cv: {
      accuracy_mean: null,
      accuracy_std: null,
      macro_f1_mean: 0.8256,
      macro_f1_std: null,
    },
    test: {
      accuracy: 0.8538,
      macro_precision: 0.8265,
      macro_recall: 0.7938,
      macro_f1: 0.8066,
      macro_ovr_auc: 0.966,
    },
    best_parameters: null,
    class_order: [0, 1, 2],
    confusion_matrix: [
      [20, 10, 0],
      [4, 46, 9],
      [0, 8, 115],
    ],
    roc: null,
    feature_importance: null,
  },
];
