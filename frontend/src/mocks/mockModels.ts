
import type {
  ModelId,
  FeatureSet,
  ModelsResponse,
} from "../types/api";

const modelIds: ModelId[] = [
  "naive_bayes",
  "decision_tree",
  "random_forest",
  "xgboost",
  "svm",
];

const featureSets: FeatureSet[] = [
  "full",
  "reduced",
];

export const mockModels: ModelsResponse = {
  models: modelIds.flatMap((model) =>
    featureSets.map((feature_set) => ({
      model,
      feature_set,
      available: model !== "decision_tree",
      dataset_id: "students_social_media_addiction",
    }))
  ),
};
