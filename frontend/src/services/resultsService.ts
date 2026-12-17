import { apiRequest, ApiError, isMockApi } from "./api";
import { isOriginalDataset, originalDatasetId } from "./datasetService";
import { featureSets, modelIds } from "./modelService";
import { classLabels } from "./predictionService";
import type {
  ClassId, ComparisonResponse, FeatureSet, ModelId, ResultDetailResponse, ResultsResponse, ResultSummary,
} from "../types/api";

type Fields = Record<string, unknown>;
type Archive = {
  models: Partial<Record<ModelId, unknown>>;
  comparison_artifacts: Record<string, Fields[] | unknown>;
};

type FlaskDetail = {
  metrics: Fields;
  model_saved: boolean;
  confusion_matrix: { labels: string[]; matrix: number[][] } | null;
  roc_curves: { curves: { label: string; fpr: number[]; tpr: number[]; auc: number }[] } | null;
  feature_importance: { feature: string; importance: number; method?: string; std?: number }[] | null;
};

async function decodeResults(response: Response): Promise<unknown> {
  const body = await response.text();
  // Flask emits non-JSON numeric tokens in saved artifacts. Leave quoted text untouched.
  const tokens = /"(?:\\.|[^"\\])*"|([:\[,]\s*)(?:NaN|-?Infinity)(?=\s*[,}\]])/g;
  return JSON.parse(body.replace(tokens, (match, prefix: string | undefined) =>
    prefix === undefined ? match : prefix + "null"));
}

const names: Record<ModelId, string> = {
  naive_bayes: "Naive Bayes", decision_tree: "Decision Tree", random_forest: "Random Forest",
  xgboost: "XGBoost", svm: "SVM",
};
const record = (value: unknown): Fields =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Fields : {};
const metric = (...values: unknown[]) => values.find((value): value is number =>
  typeof value === "number" && Number.isFinite(value)) ?? null;

function rowFor(archive: Archive, model: ModelId, view: FeatureSet) {
  const raw = archive.models[model];
  if (Array.isArray(raw)) return record(raw.find((row) => String(row["Feature Set"]).toLowerCase() === view));
  const views = record(raw);
  return record((views.views ? record(views.views) : views)[view]);
}

function archivedResults(archive: Archive): ResultSummary[] {
  const csv = archive.comparison_artifacts["cv_results.csv"];
  const cvRows: Fields[] = Array.isArray(csv) ? csv : [];
  const foldCsv = archive.comparison_artifacts["fold_results.csv"];
  const foldRows: Fields[] = Array.isArray(foldCsv) ? foldCsv : [];
  return modelIds.flatMap((model) => featureSets.flatMap((feature_set) => {
    const saved = rowFor(archive, model, feature_set);
    const tuned = record(saved.tuning_cv);
    const configurations = archive.comparison_artifacts["model_configurations.json"];
    const optimized = Array.isArray(configurations) ? configurations.find((entry) =>
      entry.model === names[model] && entry.feature_set === feature_set && entry.stage === "Optimized") : undefined;
    const parameters = record(tuned.best_params ?? saved.best_params ?? optimized?.parameters);
    const test = record(saved.final_test ?? saved.test ?? saved);
    const row = cvRows.find((entry) => entry.Model === names[model] &&
      entry["Feature Set"] === feature_set && entry.Stage === "Optimized");
    const initial = cvRows.find((entry) => entry.Model === names[model] &&
      entry["Feature Set"] === feature_set && entry.Stage === "Initial");
    const optimizedFolds = foldRows.filter((entry) => entry.Model === names[model] &&
      entry["Feature Set"] === feature_set && entry.Stage === "Optimized");
    const completeFolds = optimizedFolds.length === 5 &&
      new Set(optimizedFolds.map((entry) => Number(entry.Fold))).size === 5 &&
      [1, 2, 3, 4, 5].every((fold) => optimizedFolds.some((entry) => Number(entry.Fold) === fold));
    const foldMean = (key: string) => {
      if (!completeFolds) return null;
      const values = optimizedFolds.map((entry) => Number(entry[key]));
      return values.every(Number.isFinite) ? values.reduce((sum, value) => sum + value, 0) / 5 : null;
    };
    const foldStd = (key: string) => {
      const mean = foldMean(key);
      return mean === null ? null : Math.sqrt(optimizedFolds.reduce((sum, entry) =>
        sum + (Number(entry[key]) - mean) ** 2, 0) / 5);
    };
    const baseline = record(saved.baseline_cv);
    const initialCv = {
      accuracy_mean: metric(initial?.["CV Accuracy"], baseline.cv_accuracy_mean),
      accuracy_std: metric(baseline.cv_accuracy_std),
      macro_f1_mean: metric(initial?.["CV F1"], baseline.cv_f1_macro_mean),
      macro_f1_std: metric(initial?.["CV F1 Std"], baseline.cv_f1_macro_std),
    };
    if (!row && !initial && !Object.keys(saved).length) return [];
    const savedAccuracyMean = metric(row?.["CV Accuracy"], tuned.tuned_cv_accuracy_mean);
    const savedAccuracyStd = metric(tuned.tuned_cv_accuracy_std);
    const savedF1Mean = metric(row?.["CV F1"], tuned.tuned_cv_f1_macro_mean, saved.cv_macro_f1);
    const savedF1Std = metric(row?.["CV F1 Std"], tuned.tuned_cv_f1_macro_std);
    const cv = {
      accuracy_mean: savedAccuracyMean ?? foldMean("Accuracy"),
      accuracy_std: savedAccuracyStd ?? foldStd("Accuracy"),
      macro_f1_mean: savedF1Mean ?? foldMean("F1"),
      macro_f1_std: savedF1Std ?? foldStd("F1"),
    };
    const derived_cv_fields = [
      savedAccuracyMean === null && cv.accuracy_mean !== null ? "accuracy_mean" : null,
      savedAccuracyStd === null && cv.accuracy_std !== null ? "accuracy_std" : null,
      savedF1Mean === null && cv.macro_f1_mean !== null ? "macro_f1_mean" : null,
      savedF1Std === null && cv.macro_f1_std !== null ? "macro_f1_std" : null,
    ].filter((field): field is string => field !== null);
    const testMetrics = {
      accuracy: metric(test.test_accuracy, test.accuracy, test.Accuracy),
      macro_precision: metric(test.test_precision_macro, test.macro_precision, test.Precision),
      macro_recall: metric(test.test_recall_macro, test.macro_recall, test.Recall),
      macro_f1: metric(test.test_f1_macro, test.macro_f1, test.F1),
      macro_ovr_auc: metric(test.test_roc_auc_ovr_macro, test["ROC-AUC"]),
    };
    return [{
      model, feature_set, dataset_id: originalDatasetId, evaluation_id: null, split_id: null,
      best_parameters: Object.keys(parameters).length ? parameters : null,
      initial_cv: Object.values(initialCv).some((value) => value !== null) ? initialCv : null,
      cv: Object.values(cv).some((value) => value !== null) ? cv : null,
      derived_cv_fields,
      test: Object.values(testMetrics).some((value) => value !== null) ? testMetrics : null,
    }];
  }));
}

export async function getResults(datasetId?: string): Promise<ResultsResponse> {
  const id = isOriginalDataset(datasetId) ? originalDatasetId : datasetId!;
  if (!isOriginalDataset(id)) return { dataset_id: id, results: [] };
  if (isMockApi) return apiRequest<ResultsResponse>("/results");
  const archive = await apiRequest<Archive>("/results", {}, decodeResults);
  return { dataset_id: id, results: archivedResults(archive) };
}

export async function getComparison(datasetId?: string, featureSet?: FeatureSet): Promise<ComparisonResponse> {
  const id = isOriginalDataset(datasetId) ? originalDatasetId : datasetId!;
  if (!isOriginalDataset(id)) return { dataset_id: id, groups: [] };
  if (isMockApi) {
    return apiRequest<ComparisonResponse>(`/results/comparison${featureSet ? `?feature_set=${featureSet}` : ""}`);
  }

  // Use full-precision saved CV scores. The Flask compatibility response rounds summary metrics.
  const { results } = await getResults(id);
  return {
    dataset_id: id,
    groups: (featureSet ? [featureSet] : featureSets).flatMap((view) => {
      const entries = results.filter((result) => result.feature_set === view);
      entries.sort((left, right) => (right.cv?.macro_f1_mean ?? -1) - (left.cv?.macro_f1_mean ?? -1));
      return entries.length ? [{ feature_set: view, split_id: null, entries, best_model: null }] : [];
    }),
  };
}

export async function getModelResult(
  model: ModelId, featureSet: FeatureSet, datasetId?: string
): Promise<ResultDetailResponse> {
  if (!isOriginalDataset(datasetId)) {
    throw new ApiError("No saved evaluation is available for this uploaded dataset.", 404, "result_not_found");
  }
  const path = `/results/${model}/${featureSet}`;
  if (isMockApi) return apiRequest<ResultDetailResponse>(path);
  const [detail, archive] = await Promise.all([apiRequest<FlaskDetail>(path, {}, decodeResults), apiRequest<Archive>("/results", {}, decodeResults)]);
  const summary = archivedResults(archive).find((entry) => entry.model === model && entry.feature_set === featureSet);
  const cvFields = (fields: Fields) => ({
    accuracy_mean: metric(fields.cv_accuracy_mean),
    accuracy_std: metric(fields.cv_accuracy_std),
    macro_f1_mean: metric(fields.cv_f1_mean),
    macro_f1_std: metric(fields.cv_f1_std),
  });
  const initial = cvFields(record(detail.metrics.initial_cv));
  const tuned = cvFields(detail.metrics);
  const order = detail.confusion_matrix?.labels.map((label) => classLabels.findIndex((value) => value === label));
  const knownOrder = order?.length === classLabels.length && new Set(order).size === classLabels.length &&
    order.every((id) => id >= 0) ? order as ClassId[] : [];
  const roc = detail.roc_curves?.curves.flatMap(({ label, ...curve }) => {
    const id = classLabels.findIndex((value) => value === label);
    return id >= 0 ? [{ class_id: id as ClassId, ...curve }] : [];
  });
  return { result: {
    model, feature_set: featureSet, dataset_id: originalDatasetId, evaluation_id: null, split_id: null,
    initial_cv: { ...initial,
      accuracy_mean: summary?.initial_cv?.accuracy_mean ?? initial.accuracy_mean,
      macro_f1_mean: summary?.initial_cv?.macro_f1_mean ?? initial.macro_f1_mean,
    },
    cv: { ...tuned,
      accuracy_mean: summary?.cv?.accuracy_mean ?? tuned.accuracy_mean,
      macro_f1_mean: summary?.cv?.macro_f1_mean ?? tuned.macro_f1_mean,
    },
    test: {
      accuracy: summary?.test?.accuracy ?? metric(detail.metrics.test_accuracy),
      macro_precision: summary?.test?.macro_precision ?? metric(detail.metrics.test_precision),
      macro_recall: summary?.test?.macro_recall ?? metric(detail.metrics.test_recall),
      macro_f1: summary?.test?.macro_f1 ?? metric(detail.metrics.test_f1),
      macro_ovr_auc: summary?.test?.macro_ovr_auc ?? metric(detail.metrics.test_roc_auc),
    },
    best_parameters: detail.metrics.best_params ? record(detail.metrics.best_params) : summary?.best_parameters ?? null,
    class_order: knownOrder,
    confusion_matrix: knownOrder.length ? detail.confusion_matrix?.matrix ?? null : null,
    roc: roc?.length ? roc : null,
    feature_importance: detail.feature_importance?.map(({ feature, importance, method, std }) =>
      ({ feature, value: importance, method: method ?? null, std })) ?? null,
    model_saved: detail.model_saved,
  }};
}
