import { apiRequest, ApiError, isMockApi } from "./api";
import type { ClassId, ClassLabel, PredictionRequest, PredictionResponse, ReducedFeatures } from "../types/api";

export const classLabels = ["Low", "Moderate", "High"] as const;
// Verified against the final selection in results/comparison/selection.json.
const approvedModel = { model: "svm", feature_set: "reduced" } as const;

type FlaskPrediction = {
  model: PredictionResponse["model"];
  feature_set: PredictionResponse["feature_set"];
  class_id: ClassId;
  level: ClassLabel;
  probabilities?: { label: ClassLabel; probability: number }[];
  modelName?: string;
  inputs?: PredictionResponse["inputs"];
  recommendations?: string[];
};

export async function predict(data: PredictionRequest): Promise<PredictionResponse> {
  const body = JSON.stringify(isMockApi ? data : {
    model: data.model, feature_set: data.feature_set, inputs: data.features,
  });
  const options = { method: "POST", body };
  if (isMockApi) return { ...await apiRequest<PredictionResponse>("/predict", options), is_mock: true };

  const response = await apiRequest<FlaskPrediction>("/predict", options);
  if (response.model !== data.model || response.feature_set !== data.feature_set ||
      !classLabels[response.class_id] || classLabels[response.class_id] !== response.level) {
    throw new ApiError("The backend returned an unexpected prediction.", 502, "invalid_prediction");
  }
  const scores = new Map(response.probabilities?.map(({ label, probability }) => [label, probability]));
  const probabilities = classLabels.flatMap((label, id) => {
    const probability = scores.get(label);
    return probability !== undefined && Number.isFinite(probability) && probability >= 0 && probability <= 1
      ? [{ label, class_id: id as ClassId, probability }] : [];
  });
  // Verified SVM Reduced exposes predict_proba. Flask rounding can yield a one-hot result.
  const isApprovedPipeline = response.model === approvedModel.model && response.feature_set === approvedModel.feature_set;
  const hasScores = probabilities.length === classLabels.length &&
    Math.abs(probabilities.reduce((sum, item) => sum + item.probability, 0) - 1) <= 0.001 &&
    (isApprovedPipeline || probabilities.filter(({ probability }) => probability > 0).length > 1);
  return {
    model: response.model,
    feature_set: response.feature_set,
    dataset_id: null,
    class_id: response.class_id,
    label: response.level,
    probabilities: hasScores ? probabilities : [],
    model_name: response.modelName,
    inputs: response.inputs,
    recommendations: response.recommendations,
    is_mock: false,
  };
}

export function predictAssessment(features: ReducedFeatures) {
  const { Age, Gender, Academic_Level, Avg_Daily_Usage_Hours, Most_Used_Platform, Sleep_Hours_Per_Night } = features;
  return predict({
    ...approvedModel,
    features: { Age, Gender, Academic_Level, Avg_Daily_Usage_Hours, Most_Used_Platform, Sleep_Hours_Per_Night },
  });
}
