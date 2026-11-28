import type { ErrorCode } from "./types";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: ErrorCode | string,
    readonly status: number,
    readonly details: unknown = null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: { code: string; details?: unknown };
}

/** Sends a request and unwraps the envelope; throws ApiError on any failure. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError("Server not reachable", "NETWORK_ERROR", 0);
  }
  let body: Envelope<T> | null = null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    body = null;
  }
  if (res.ok && body?.success && body.data !== undefined) return body.data;
  throw new ApiError(
    body?.message ?? `HTTP ${res.status}`,
    body?.error?.code ?? "INTERNAL_ERROR",
    res.status,
    body?.error?.details ?? null,
  );
}
