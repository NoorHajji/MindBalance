import { apiRequest } from "./api";

export type AuthUser = { id: number; email: string };

export function getCurrentUser() {
  return apiRequest<{ user: AuthUser | null }>("/auth/me");
}

export function logout() {
  return apiRequest<{ message: string }>("/auth/logout", { method: "POST" });
}

export function register(email: string, password: string) {
  return apiRequest<{ user: AuthUser }>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function login(email: string, password: string) {
  return apiRequest<{ user: AuthUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}
