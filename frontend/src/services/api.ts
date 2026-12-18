// TODO: Configure the shared API client and error handling.

import { handleMockRequest } from "../mocks/mockApi";
import type { ApiErrorResponse } from "../types/api";

const configuredApiUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");
const API_BASE_URL = configuredApiUrl.endsWith("/api")
  ? configuredApiUrl
  : `${configuredApiUrl}/api`;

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
  options: RequestInit = {},
  decode: (response: Response) => Promise<unknown> = (response) => response.json()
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
        credentials: "include",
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
    const data: (ApiErrorResponse | { error: string; details?: string[] | string }) | null = await response
      .json()
      .catch(() => null);

    if (data && typeof data.error === "string") {
      const details = "details" in data ? data.details : undefined;
      throw new ApiError(data.error, response.status,
        response.status === 400 && Array.isArray(details) ? "validation_error" : "http_error",
        (Array.isArray(details) ? details : []).map((message) => ({ field: "", message })));
    }

    const structured = typeof data?.error === "object" ? data.error : undefined;
    throw new ApiError(
      structured?.message || "Something went wrong.",
      response.status,
      structured?.code || "unknown_error",
      structured?.details || []
    );
  }

  try {
    return (await decode(response)) as T;
  } catch {
    throw new ApiError("The backend returned an invalid JSON response.", 502, "invalid_response");
  }
}
