// TODO: Configure the shared API client and error handling.

import { handleMockRequest } from "../mocks/mockApi";
import type { ApiErrorResponse } from "../types/api";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export const isMockApi = import.meta.env.VITE_USE_MOCK_API === "true";

export class ApiError extends Error {
  status: number;
  code: string;
  details: { field: string; message: string }[];

  constructor(
    message: string,
    status: number,
    code: string,
    details: { field: string; message: string }[] = []
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  if (isMockApi) {
    response = handleMockRequest(endpoint, options);
  } else {
    try {
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
      });
    } catch {
      throw new ApiError(
        "Unable to connect to the server.",
        0,
        "network_error"
      );
    }
  }

  if (!response.ok) {
    const data: ApiErrorResponse | null = await response
      .json()
      .catch(() => null);

    throw new ApiError(
      data?.error?.message || "Something went wrong.",
      response.status,
      data?.error?.code || "unknown_error",
      data?.error?.details || []
    );
  }

  return (await response.json()) as T;
}
