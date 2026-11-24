/** Thin fetch wrapper for the Express API. Cookies are sent on every call. */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  const body = (await response.json().catch(() => null)) as
    | { success?: boolean; data?: T; error?: { message?: string } }
    | null;

  if (!response.ok || !body?.success) {
    throw new Error(body?.error?.message ?? `Request failed (${response.status})`);
  }
  return body.data as T;
}

export { API_URL };
