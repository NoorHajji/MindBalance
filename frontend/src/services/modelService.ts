import { apiRequest, isMockApi } from "./api";
import type { FeatureSet, HealthResponse, ModelId, ModelsResponse } from "../types/api";

export const modelIds: readonly ModelId[] = ["naive_bayes", "decision_tree", "random_forest", "xgboost", "svm"];
export const featureSets: readonly FeatureSet[] = ["full", "reduced"];

type Inventory = {
  models: { id: ModelId; variants: Record<FeatureSet, { available: boolean; artifact: string | null }> }[];
  total_loaded: number;
  load_errors: Record<string, string>;
};

export async function getModels(): Promise<ModelsResponse> {
  if (isMockApi) return apiRequest<ModelsResponse>("/models");
  const inventory = await apiRequest<Inventory>("/models");
  return {
    models: inventory.models.filter(({ id }) => modelIds.includes(id)).flatMap(({ id, variants }) =>
      featureSets.map((feature_set) => ({
        model: id, feature_set, available: variants[feature_set]?.available === true,
        artifact: variants[feature_set]?.artifact ?? null, dataset_id: null,
      }))),
    total_loaded: inventory.total_loaded,
    load_errors: inventory.load_errors,
  };
}

export function checkHealth() {
  return apiRequest<HealthResponse>("/health");
}
