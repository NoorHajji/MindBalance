import type { PredictionRequest, PredictionResponse } from "../types/api";

// Fixed demonstration response for frontend testing only.
export function mockPredict(request: PredictionRequest): PredictionResponse {
  return {
    model: request.model,
    feature_set: request.feature_set,
    dataset_id: "students_social_media_addiction",
    class_id: 1,
    label: "Moderate",
    probabilities: [
      { class_id: 0, label: "Low", probability: 0.20 },
      { class_id: 1, label: "Moderate", probability: 0.65 },
      { class_id: 2, label: "High", probability: 0.15 },
    ],
  };
}
