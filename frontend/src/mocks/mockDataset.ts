import type { DatasetResponse, DatasetStatistics } from "../types/api";

export const mockDataset: DatasetResponse = {
  dataset: {
    dataset_id: "students_social_media_addiction",
    source: "original",
    display_name: "Students Social Media Addiction",
    row_count: 705,
    columns: [
      "Student_ID",
      "Age",
      "Gender",
      "Academic_Level",
      "Country",
      "Avg_Daily_Usage_Hours",
      "Most_Used_Platform",
      "Affects_Academic_Performance",
      "Sleep_Hours_Per_Night",
      "Mental_Health_Score",
      "Relationship_Status",
      "Conflicts_Over_Social_Media",
      "Addicted_Score",
    ],
  },
};

export const mockDatasetStatistics: DatasetStatistics = {
  dataset_id: "students_social_media_addiction",
  row_count: 705,
  missing_counts: Object.fromEntries(
    mockDataset.dataset.columns.map((column) => [column, 0])
  ),
  numeric_summary: {},
  category_counts: {},
  target_distribution: { "0": 100, "1": 197, "2": 408 },
};
