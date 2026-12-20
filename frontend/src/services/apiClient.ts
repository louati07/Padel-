/**
 * The ONLY place where fetch() is called.
 * Adds the base URL, the JSON headers and the staff token (if logged in), turns error
 * responses into ApiError, and returns typed data to the services.
 */

import { tokenStorage } from "./tokenStorage";

export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  status: number; // HTTP status code (0 = API unreachable)
  detail: string; // message to show to the user (French, from the API)
  fields: string[]; // invalid fields reported by a 422 validation error

  constructor(status: number, detail: string, fields: string[] = []) {
    super(detail);
    this.status = status;
    this.detail = detail;
    this.fields = fields;
  }
}

interface ValidationIssue {
  loc: (string | number)[];
  msg: string;
}

function isValidationIssue(value: unknown): value is ValidationIssue {
  return typeof value === "object" && value !== null && "loc" in value && "msg" in value;
}

/** Reads {"detail": "..."} (our errors) or {"detail": [...]} (Pydantic 422 errors). */
async function toApiError(response: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // response without JSON body
  }
  const detail = typeof body === "object" && body !== null && "detail" in body ? body.detail : null;

  if (typeof detail === "string") {
    return new ApiError(response.status, detail);
  }
  if (Array.isArray(detail)) {
    const issues = detail.filter(isValidationIssue);
    const fields = issues.map((issue) => String(issue.loc[issue.loc.length - 1]));
    // Our own validators produce "Value error, <French message>": keep only the message
    const message = issues.map((issue) => `${issue.loc[issue.loc.length - 1]} : ${issue.msg.replace(/^Value error, /, "")}`).join(" · ");
    return new ApiError(response.status, `Données invalides — ${message}`, fields);
  }
  return new ApiError(response.status, `Erreur ${response.status}`);
}

async function request<T>(path: string, method: string, body?: unknown): Promise<T> {
  const token = tokenStorage.get();
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`; // staff routes need it, public routes ignore it
  }
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Impossible de joindre l'API. Le backend est-il démarré ?");
  }
  if (response.status === 401 && token) {
    // The token we sent is no longer valid (expired or logged out): forget it.
    // Only the staff area needs a login; a visitor of the public site stays where they are.
    tokenStorage.clear();
    const path = window.location.pathname;
    if (path.startsWith("/admin") && !path.startsWith("/admin/login")) {
      window.location.assign("/admin/login?expired=1");
    }
  }
  if (!response.ok) {
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T; // DELETE: no content
  }
  return (await response.json()) as T;
}

/** Builds "?a=1&b=x" from an object, skipping empty values. */
export function toQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.append(key, String(value));
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path, "GET"),
  post: <T>(path: string, body: unknown) => request<T>(path, "POST", body),
  put: <T>(path: string, body: unknown) => request<T>(path, "PUT", body),
  patch: <T>(path: string, body: unknown) => request<T>(path, "PATCH", body),
  delete: (path: string) => request<void>(path, "DELETE"),
};
