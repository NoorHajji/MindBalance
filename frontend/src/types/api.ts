// TODO: Define TypeScript types from the approved API contract.

export type ModelId =
  | "naive_bayes"
  | "decision_tree"
  | "random_forest"
  | "xgboost"
  | "svm";

export type FeatureSet = "full" | "reduced";

export type ClassId = 0 | 1 | 2;

export type ClassLabel = "Low" | "Moderate" | "High";

// ==================== Features ====================

export interface ReducedFeatures {
  Age: number | null;
  Gender: string | null;
  Academic_Level: string | null;
  Avg_Daily_Usage_Hours: number | null;
  Most_Used_Platform: string | null;
  Sleep_Hours_Per_Night: number | null;
}

export interface FullFeatures extends ReducedFeatures {
  Mental_Health_Score: number | null;
  Conflicts_Over_Social_Media: number | null;
  Affects_Academic_Performance: string | null;
  Relationship_Status: string | null;
}

// ==================== Models ====================

export interface ModelVariant {
  model: ModelId;
  feature_set: FeatureSet;
  available: boolean;
  artifact?: string | null;
  dataset_id: string | null;
}

export interface ModelsResponse {
  models: ModelVariant[];
  total_loaded?: number;
  load_errors?: Record<string, string>;
}

export interface HealthResponse {
  status: string;
}

// ==================== Prediction ====================

export type PredictionRequest =
  | {
      model: ModelId;
      feature_set: "reduced";
      features: ReducedFeatures;
    }
  | {
      model: ModelId;
      feature_set: "full";
      features: FullFeatures;
    };

export interface Probability {
  class_id: ClassId;
  label: ClassLabel;
  probability: number;
}

export interface PredictionResponse {
  model: ModelId;
  feature_set: FeatureSet;
  dataset_id: string | null;
  class_id: ClassId;
  label: ClassLabel;
  probabilities: Probability[] | null;
  is_mock?: boolean;
  model_name?: string;
  inputs?: { label: string; value: string }[];
  recommendations?: string[];
}

// ==================== Dataset ====================

export interface Dataset {
  dataset_id: string;
  source: "original";
  display_name: string;
  row_count: number;
  columns: string[];
}

export interface DatasetResponse {
  dataset: Dataset;
}

export interface NumericSummary {
  count: number | null;
  mean: number | null;
  median: number | null;
  std: number | null;
  min: number | null;
  max: number | null;
}

export interface DatasetStatistics {
  dataset_id: string;
  row_count: number;
  missing_counts: Record<string, number>;
  numeric_summary: Record<string, NumericSummary>;
  category_counts: Record<string, Record<string, number>>;
  target_distribution: Record<string, number> | null;
}

// ==================== Evaluation Metrics ====================

export interface CVMetrics {
  accuracy_mean: number | null;
  accuracy_std: number | null;
  macro_f1_mean: number | null;
  macro_f1_std: number | null;
}

export interface TestMetrics {
  accuracy: number | null;
  macro_precision: number | null;
  macro_recall: number | null;
  macro_f1: number | null;
  macro_ovr_auc: number | null;
}

export interface ResultSummary {
  model: ModelId;
  feature_set: FeatureSet;
  dataset_id: string;
  evaluation_id: string | null;
  split_id: string | null;
  cv: CVMetrics | null;
  initial_cv?: CVMetrics | null;
  best_parameters?: Record<string, unknown> | null;
  test: TestMetrics | null;
  cv_sources?: Record<string, string>;
  derived_cv_fields?: string[];
  cv_std_convention?: string;
}

// ==================== Visualizations ====================

export interface ROCCurve {
  class_id: ClassId;
  fpr: number[];
  tpr: number[];
  auc: number;
}

export interface FeatureImportance {
  feature: string;
  value: number;
  method: string | null;
  std?: number | null;
}

export interface ResultDetail extends ResultSummary {
  model_saved?: boolean;
  best_parameters: Record<string, unknown> | null;
  class_order: ClassId[];
  confusion_matrix: number[][] | null;
  roc: ROCCurve[] | null;
  feature_importance: FeatureImportance[] | null;
}

// ==================== Model Comparison ====================

export interface ComparisonGroup {
  feature_set: FeatureSet;
  split_id: string | null;
  entries: ResultSummary[];
  best_model: ModelId | null;
}

export interface ResultsResponse {
  dataset_id: string;
  results: ResultSummary[];
}

export interface ComparisonResponse {
  dataset_id: string;
  groups: ComparisonGroup[];
}

export interface ResultDetailResponse {
  result: ResultDetail;
}

// ==================== API Errors ====================

export interface ErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details: ErrorDetail[];
  };
}
