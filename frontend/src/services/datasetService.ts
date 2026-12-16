// TODO: Add dataset metadata, statistics, and upload clients.

import { apiRequest } from "./api";
import type {
  DatasetResponse,
  DatasetStatistics,
  DatasetUploadResponse,
} from "../types/api";

export function getDataset(datasetId?: string) {
  const query = datasetId
    ? `?dataset_id=${encodeURIComponent(datasetId)}`
    : "";

  return apiRequest<DatasetResponse>(`/dataset${query}`);
}

export function getDatasetStatistics(datasetId?: string) {
  const query = datasetId
    ? `?dataset_id=${encodeURIComponent(datasetId)}`
    : "";

  return apiRequest<DatasetStatistics>(
    `/dataset/statistics${query}`
  );
}

export function uploadDataset(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  return apiRequest<DatasetUploadResponse>(
    "/dataset/upload",
    {
      method: "POST",
      body: formData,
    }
  );
}
