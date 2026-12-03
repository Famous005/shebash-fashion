import { getAccessToken } from "./auth";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api";

type FetchOptions = Omit<RequestInit, "body"> & { body?: unknown };

async function apiFetch<T>(
  path: string,
  options: FetchOptions = {},
  auth = false
): Promise<T> {
  const { body, headers: extraHeaders, ...rest } = options;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(extraHeaders as Record<string, string> ?? {}),
  };

  if (auth) {
    const token = getAccessToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw err;
  }

  return res.json() as Promise<T>;
}

export const api = {
  get:  <T>(path: string, auth = false) =>
    apiFetch<T>(path, { method: "GET" }, auth),
  post: <T>(path: string, body: unknown, auth = false) =>
    apiFetch<T>(path, { method: "POST", body }, auth),
  patch: <T>(path: string, body: unknown, auth = false) =>
    apiFetch<T>(path, { method: "PATCH", body }, auth),
  delete: <T>(path: string, auth = false) =>
    apiFetch<T>(path, { method: "DELETE" }, auth),
};