import { getApiBaseUrl } from "@/lib/api-base";

async function getAccessToken() {
  const response = await fetch("/api/auth/token", {
    credentials: "same-origin",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Your session has ended. Please sign in again.");
  }

  const payload: unknown = await response.json().catch(() => null);
  const token =
    payload && typeof payload === "object"
      ? (payload as { token?: unknown }).token
      : undefined;

  if (typeof token !== "string" || !token) {
    throw new Error("Your session has ended. Please sign in again.");
  }

  return token;
}

async function sendRequest(path: string, init: RequestInit, token: string) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");

  return fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}

export async function adminApiFetch(path: string, init: RequestInit = {}) {
  let response = await sendRequest(path, init, await getAccessToken());

  if (response.status === 401) {
    response = await sendRequest(path, init, await getAccessToken());
  }

  return response;
}
