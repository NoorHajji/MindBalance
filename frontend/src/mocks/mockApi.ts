import type {
  ApiErrorResponse,
  ComparisonGroup,
  ErrorDetail,
  FeatureSet,
  PredictionRequest,
  ResultSummary,
} from "../types/api";
import { mockDataset, mockDatasetStatistics } from "./mockDataset";
import { mockModels } from "./mockModels";
import { mockPredict } from "./mockPrediction";
import { mockResults } from "./mockResults";

const originalDatasetId = mockDataset.dataset.dataset_id;

function errorResponse(status: number, code: string, message: string, details: ErrorDetail[] = []) {
  const body: ApiErrorResponse = { error: { code, message, details } };
  return Response.json(body, { status });
}

function isFeatureSet(value: unknown): value is FeatureSet {
  return value === "full" || value === "reduced";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const reducedFields = ["Age", "Gender", "Academic_Level", "Avg_Daily_Usage_Hours",
  "Most_Used_Platform", "Sleep_Hours_Per_Night"];
const fullFields = [...reducedFields, "Mental_Health_Score", "Conflicts_Over_Social_Media",
  "Affects_Academic_Performance", "Relationship_Status"];
const numericFields: Record<string, [min: number, max: number, integer: boolean]> = {
  Age: [1, 120, true],
  Avg_Daily_Usage_Hours: [0, 24, false],
  Sleep_Hours_Per_Night: [0, 24, false],
  Mental_Health_Score: [1, 10, false],
  Conflicts_Over_Social_Media: [0, Infinity, true],
};

function predictResponse(body: RequestInit["body"]) {
  let request: unknown;
  try {
    if (typeof body !== "string") throw new Error("Expected JSON");
    request = JSON.parse(body);
  } catch {
    return errorResponse(400, "invalid_json", "Send a valid JSON prediction request.");
  }
  if (!isObject(request) || !isFeatureSet(request.feature_set) || !isObject(request.features)) {
    return errorResponse(422, "validation_error", "Provide a valid feature set and a features object.");
  }
  const variant = mockModels.models.find(({ model, feature_set }) =>
    model === request.model && feature_set === request.feature_set);
  if (!variant) return errorResponse(404, "model_not_found", "The requested model was not found.");
  if (!variant.available) return errorResponse(503, "model_unavailable", "The requested model is unavailable.");

  const features = request.features;
  const fields = request.feature_set === "full" ? fullFields : reducedFields;
  const details: ErrorDetail[] = [];
  for (const field of fields) {
    const value = features[field];
    // The current mock catalog represents pipelines with imputers.
    if (value === null) continue;
    const range = numericFields[field];
    const valid = range
      ? typeof value === "number" && Number.isFinite(value) &&
        value >= range[0] && value <= range[1] && (!range[2] || Number.isInteger(value))
      : typeof value === "string" && value.trim().length > 0;
    if (!valid) details.push({ field: `features.${field}`, message: "Missing or invalid value." });
  }
  for (const field of Object.keys(features)) {
    if (!fields.includes(field)) details.push({ field: `features.${field}`, message: "Unexpected feature." });
  }
  if (details.length) return errorResponse(422, "validation_error", "One or more fields are invalid.", details);

  // The fixture uses only the validated model and feature-set identifiers.
  return Response.json(mockPredict(request as PredictionRequest));
}

function comparisonGroups(results: ResultSummary[]): ComparisonGroup[] {
  const groups = new Map<string, ComparisonGroup>();
  for (const result of results) {
    const key = `${result.feature_set}:${result.split_id}`;
    const group = groups.get(key) ?? {
      feature_set: result.feature_set,
      split_id: result.split_id,
      entries: [],
      best_model: null,
    };
    group.entries.push(result);
    groups.set(key, group);
  }
  // This fixture set only contains XGBoost evaluations.
  return [...groups.values()];
}

export function handleMockRequest(endpoint: string, options: RequestInit = {}): Response {
  const { pathname, searchParams } = new URL(endpoint, "http://mindbalance.mock");
  const method = (options.method ?? "GET").toUpperCase();
  const datasetId = searchParams.get("dataset_id") ?? originalDatasetId;
  const featureSet = searchParams.get("feature_set");

  if (method === "POST" && pathname === "/predict") return predictResponse(options.body);
  if (method === "POST" && pathname === "/dataset/upload") {
    return errorResponse(410, "dataset_upload_disabled", "CSV uploads are disabled. Explore Data loads the project dataset.");
  }
  if (method === "GET") {
    if (pathname === "/health") return Response.json({ status: "ok" });
    if (pathname === "/models") return Response.json(mockModels);
    if (pathname === "/dataset" || pathname === "/dataset/statistics") {
      if (datasetId !== originalDatasetId) {
        return errorResponse(404, "dataset_not_found", "The requested dataset was not found in mock mode.");
      }
      return Response.json(pathname === "/dataset" ? mockDataset : mockDatasetStatistics);
    }

    if (pathname === "/results" || pathname === "/results/comparison") {
      if (featureSet !== null && !isFeatureSet(featureSet)) {
        return errorResponse(422, "validation_error", "Invalid feature set.", [
          { field: "feature_set", message: "Expected full or reduced." },
        ]);
      }
      const results: ResultSummary[] = mockResults
        .filter((result) => result.dataset_id === datasetId && (!featureSet || result.feature_set === featureSet))
        .map(({ model, feature_set, dataset_id, evaluation_id, split_id, cv, test }) =>
          ({ model, feature_set, dataset_id, evaluation_id, split_id, cv, test }));
      return pathname === "/results"
        ? Response.json({ dataset_id: datasetId, results })
        : Response.json({ dataset_id: datasetId, groups: comparisonGroups(results) });
    }

    const detail = /^\/results\/([^/]+)\/([^/]+)$/.exec(pathname);
    if (detail) {
      const [, model, view] = detail;
      const result = mockResults.find((entry) =>
        entry.model === model && entry.feature_set === view && entry.dataset_id === datasetId);
      return result
        ? Response.json({ result })
        : errorResponse(404, "result_not_found", "No evaluation exists for this model, feature set, and dataset.");
    }
  }
  return errorResponse(404, "endpoint_not_found", "This endpoint is unavailable in mock mode.");
}

