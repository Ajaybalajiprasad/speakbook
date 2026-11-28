import { request } from "./client";
import type { UnderstandData, UnderstandRequest } from "./types";

export function understand(body: UnderstandRequest): Promise<UnderstandData> {
  return request<UnderstandData>("/understand", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
