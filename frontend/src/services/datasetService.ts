import { apiRequest, ApiError, isMockApi } from "./api";
import type { Dataset, DatasetResponse, DatasetStatistics, DatasetUploadResponse, NumericSummary } from "../types/api";

export const originalDatasetId = isMockApi ? "students_social_media_addiction" : "default";
export const isOriginalDataset = (id?: string) =>
  id === undefined || id === "default" || id === "students_social_media_addiction";

const queryFor = (id?: string) => id ? `?dataset_id=${encodeURIComponent(isOriginalDataset(id) ? originalDatasetId : id)}` : "";

type DatasetInfo = {
  active_dataset: string;
  available_datasets: { id: string; name: string; source: "default" | "uploaded" }[];
  rows: number;
  column_names: string[];
  missing_values_by_column: Record<string, number>;
};

type Stats = {
  dataset_id: string;
  total_samples: number;
  class_balance?: { label: string; count: number }[];
  numeric_summary?: Record<string, Omit<NumericSummary, "count">>;
  categorical_distributions?: Record<string, { category: string; count: number }[]>;
};

function normalizeDataset(info: DatasetInfo): Dataset {
  const metadata = info.available_datasets.find((entry) => entry.id === info.active_dataset);
  return {
    dataset_id: info.active_dataset,
    source: info.active_dataset === originalDatasetId ? "original" : "upload",
    display_name: metadata?.name ?? info.active_dataset,
    row_count: info.rows,
    columns: info.column_names,
  };
}

export async function getDataset(datasetId?: string): Promise<DatasetResponse> {
  const url = `/dataset${queryFor(datasetId)}`;
  if (isMockApi) return apiRequest<DatasetResponse>(url);
  return { dataset: normalizeDataset(await apiRequest<DatasetInfo>(url)) };
}

export async function getDatasetStatistics(datasetId?: string): Promise<DatasetStatistics> {
  const query = queryFor(datasetId);
  const url = `/dataset/statistics${query}`;
  if (isMockApi) return apiRequest<DatasetStatistics>(url);
  const [stats, metadata] = await Promise.all([
    apiRequest<Stats>(url), apiRequest<DatasetInfo>(`/dataset${query}`),
  ]);
  if (stats.dataset_id !== metadata.active_dataset) {
    throw new ApiError("The backend returned statistics for a different dataset.", 502, "dataset_mismatch");
  }
  const classIds = ["Low", "Moderate", "High"];
  const knownClasses = (stats.class_balance ?? []).filter(({ label }) => classIds.includes(label));
  return {
    dataset_id: stats.dataset_id,
    row_count: stats.total_samples,
    missing_counts: metadata.missing_values_by_column,
    numeric_summary: Object.fromEntries(Object.entries(stats.numeric_summary ?? {}).map(([key, summary]) =>
      [key, { ...summary, count: metadata.missing_values_by_column[key] === undefined
        ? null : stats.total_samples - metadata.missing_values_by_column[key] }])),
    category_counts: Object.fromEntries(Object.entries(stats.categorical_distributions ?? {}).map(([key, values]) =>
      [key, Object.fromEntries(values.map(({ category, count }) => [category, count]))])),
    target_distribution: knownClasses.length ? Object.fromEntries(knownClasses.map(({ label, count }) =>
      [String(classIds.indexOf(label)), count])) : null,
  };
}

export async function uploadDataset(file: File): Promise<DatasetUploadResponse> {
  const body = new FormData();
  body.append("file", file);
  const options = { method: "POST", body };
  if (isMockApi) return apiRequest<DatasetUploadResponse>("/dataset/upload", options);
  const { info, warnings } = await apiRequest<{ info: DatasetInfo; warnings?: string[] }>("/dataset/upload", options);
  return { dataset: normalizeDataset(info), warnings: warnings ?? [] };
}
