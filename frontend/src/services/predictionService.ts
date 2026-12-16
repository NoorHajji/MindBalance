// TODO: Add the prediction API client.

import { apiRequest } from "./api";
import type {
  PredictionRequest,
  PredictionResponse,
} from "../types/api";

export function predict(data: PredictionRequest) {
  return apiRequest<PredictionResponse>("/predict", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

