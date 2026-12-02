export type PredictionResultData = {
  level: string;
  probabilities: { label: string; probability: number }[];
  modelName: string;
  fullName?: string;
  inputs?: { label: string; value: string }[];
  factors?: { label: string; value: string }[];
  recommendations: string[];
};
