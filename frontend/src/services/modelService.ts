// TODO: Add the model catalog API client.

import { apiRequest } from "./api";
import type {
  ModelsResponse,
  HealthResponse,
} from "../types/api";

export function getModels() {
  return apiRequest<ModelsResponse>("/models");
}

export function checkHealth() {
  return apiRequest<HealthResponse>("/health");
}
