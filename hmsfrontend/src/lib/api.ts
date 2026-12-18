import axios, { AxiosError } from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

/** Sent when the API no longer accepts the session (expired or blocked). */
export const SIGNED_OUT_EVENT = "hms:signed-out";

/** Turn API errors into plain Errors carrying the server's message. */
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string | string[] }>) => {
    if (error.response?.status === 401) window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    const data = error.response?.data;
    let message = Array.isArray(data?.message)
      ? data.message[0]
      : data?.message;

    if (!message) {
      message = error.response
        ? `Request failed (${error.response.status})`
        : "Cannot reach the server. Make sure the backend is running.";
    }

    const wrapped = new Error(message) as Error & { status?: number };
    wrapped.status = error.response?.status;
    return Promise.reject(wrapped);
  }
);

export function errorMessage(error: unknown, fallback = "Something went wrong") {
  return error instanceof Error ? error.message : fallback;
}

export default api;
