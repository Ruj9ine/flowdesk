import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

/** Always same-origin: Vite proxy in dev, Vercel rewrite in production (keeps cookies first-party). */
export const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
  headers: { "X-Requested-With": "flowdesk" }, // CSRF header required by the API on writes
});

export const SESSION_EXPIRED_EVENT = "flowdesk:session-expired";

let refreshing: Promise<void> | null = null;

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const isAuthCall = original?.url?.startsWith("/auth/");
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        refreshing ??= api.post("/auth/refresh").then(() => undefined).finally(() => { refreshing = null; });
        await refreshing;
        return api(original);
      } catch {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
    }
    return Promise.reject(error);
  }
);

export interface ApiErrorShape { message: string; code?: string; fieldErrors?: Record<string, string[]>; status?: number }

export function toApiError(e: unknown): ApiErrorShape {
  if (axios.isAxiosError(e)) {
    const d = e.response?.data as { message?: string; code?: string; details?: Record<string, string[]> } | undefined;
    return {
      message: d?.message ?? (e.response ? "Something went wrong. Try again." : "Can't reach the server. Check your connection."),
      code: d?.code,
      fieldErrors: d?.details,
      status: e.response?.status,
    };
  }
  return { message: e instanceof Error ? e.message : "Something went wrong. Try again." };
}

export const errorMessage = (e: unknown) => toApiError(e).message;
