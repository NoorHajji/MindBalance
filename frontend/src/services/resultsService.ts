// TODO: Add evaluation and comparison API clients.

import { apiRequest } from "./api";
import type {
  ModelId,
  FeatureSet,
  ResultsResponse,
  ComparisonResponse,
  ResultDetailResponse,
} from "../types/api";

export function getResults(datasetId?: string) {
  const query = datasetId
    ? `?dataset_id=${encodeURIComponent(datasetId)}`
    : "";

  return apiRequest<ResultsResponse>(`/results${query}`);
}

export function getComparison(
  datasetId?: string,
  featureSet?: FeatureSet
) {
  const params = new URLSearchParams();

  if (datasetId) {
    params.set("dataset_id", datasetId);
  }

  if (featureSet) {
    params.set("feature_set", featureSet);
  }

  const query = params.toString();

  return apiRequest<ComparisonResponse>(
    `/results/comparison${query ? `?${query}` : ""}`
  );
}

export function getModelResult(
  model: ModelId,
  featureSet: FeatureSet,
  datasetId?: string
) {
  const query = datasetId
    ? `?dataset_id=${encodeURIComponent(datasetId)}`
    : "";

  return apiRequest<ResultDetailResponse>(
    `/results/${model}/${featureSet}${query}`
  );
}
