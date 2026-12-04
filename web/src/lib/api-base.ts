export function getApiBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

  return baseUrl.replace(/\/+$/, "");
}
