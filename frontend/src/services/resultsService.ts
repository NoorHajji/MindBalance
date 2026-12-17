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
  feature_importance: { feature: string; importance: number }[] | null;
  feature_importance_method: string | null;
  holdout_note: string | null;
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
    const derivedMean = (key: string) => completeFolds
      ? optimizedFolds.reduce((sum, entry) => sum + Number(entry[key]), 0) / 5 : null;
    const derivedStd = (key: string) => {
      const mean = derivedMean(key);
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
    const cv = {
      accuracy_mean: metric(row?.["CV Accuracy"], tuned.tuned_cv_accuracy_mean, derivedMean("Accuracy")),
      accuracy_std: metric(tuned.tuned_cv_accuracy_std, derivedStd("Accuracy")),
      macro_f1_mean: metric(row?.["CV F1"], tuned.tuned_cv_f1_macro_mean, saved.cv_macro_f1, derivedMean("F1")),
      macro_f1_std: metric(row?.["CV F1 Std"], tuned.tuned_cv_f1_macro_std, derivedStd("F1")),
    };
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

  type FlaskComparison = {
    comparison: {
      model: ModelId; feature_set: FeatureSet;
      cv_accuracy_mean: number | null; cv_accuracy_std: number | null;
      cv_f1_mean: number | null; cv_f1_std: number | null;
      test_accuracy: number | null; test_precision: number | null; test_recall: number | null;
      test_f1: number | null; test_roc_auc: number | null;
      cv_sources?: Record<string, string>; derived_cv_fields?: string[]; cv_std_convention?: string;
    }[];
  };
  const suffix = `?dataset_id=${encodeURIComponent(originalDatasetId)}${featureSet ? `&feature_set=${featureSet}` : ""}`;
  const [{ comparison }, { results }] = await Promise.all([
    apiRequest<FlaskComparison>(`/results/comparison${suffix}`, {}, decodeResults), getResults(id),
  ]);
  return {
    dataset_id: id,
    groups: (featureSet ? [featureSet] : featureSets).flatMap((view) => {
      const entries = comparison.filter((row) => row.feature_set === view).map((row) => {
        const saved = results.find((result) => result.model === row.model && result.feature_set === view);
        return {
          model: row.model, feature_set: view, dataset_id: id, evaluation_id: null, split_id: null,
          best_parameters: saved?.best_parameters ?? null, initial_cv: saved?.initial_cv ?? null,
          cv: {
            accuracy_mean: row.cv_accuracy_mean, accuracy_std: row.cv_accuracy_std,
            macro_f1_mean: row.cv_f1_mean, macro_f1_std: row.cv_f1_std,
          },
          test: {
            accuracy: row.test_accuracy, macro_precision: row.test_precision, macro_recall: row.test_recall,
            macro_f1: row.test_f1, macro_ovr_auc: row.test_roc_auc,
          },
          cv_sources: row.cv_sources, derived_cv_fields: row.derived_cv_fields,
          cv_std_convention: row.cv_std_convention,
        };
      });
      entries.sort((left, right) => (right.cv?.macro_f1_mean ?? -1) - (left.cv?.macro_f1_mean ?? -1));
      return entries.length ? [{ feature_set: view, split_id: null, entries, best_model: null }] : [];
    }),
  };
}

export async function getModelResult(
  model: ModelId, featureSet: FeatureSet, datasetId?: string
): Promise<ResultDetailResponse> {
  if (!isOriginalDataset(datasetId)) {
    throw new ApiError("No saved evaluation is available for this dataset.", 404, "result_not_found");
  }
  const path = `/results/${model}/${featureSet}`;
  if (isMockApi) return apiRequest<ResultDetailResponse>(path);
  const [detail, archive] = await Promise.all([apiRequest<FlaskDetail>(path, {}, decodeResults), apiRequest<Archive>("/results", {}, decodeResults)]);
  const summary = archivedResults(archive).find((entry) => entry.model === model && entry.feature_set === featureSet);
  const order = detail.confusion_matrix?.labels.map((label) => classLabels.findIndex((value) => value === label));
  const knownOrder = order?.length === classLabels.length && new Set(order).size === classLabels.length &&
    order.every((id) => id >= 0) ? order as ClassId[] : [];
  const roc = detail.roc_curves?.curves.flatMap(({ label, ...curve }) => {
    const id = classLabels.findIndex((value) => value === label);
    return id >= 0 ? [{ class_id: id as ClassId, ...curve }] : [];
  });
  return { result: {
    model, feature_set: featureSet, dataset_id: originalDatasetId, evaluation_id: null, split_id: null,
    initial_cv: summary?.initial_cv ?? null,
    cv: summary?.cv ?? null, test: summary?.test ?? null,
    best_parameters: detail.metrics.best_params ? record(detail.metrics.best_params) : summary?.best_parameters ?? null,
    class_order: knownOrder,
    confusion_matrix: knownOrder.length ? detail.confusion_matrix?.matrix ?? null : null,
    roc: roc?.length ? roc : null,
    feature_importance: detail.feature_importance?.map(({ feature, importance }) =>
      ({ feature, value: importance, method: detail.feature_importance_method })) ?? null,
    model_saved: detail.model_saved,
  }};
}
