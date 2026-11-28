import { request } from "./client";
import type { HealthData } from "./types";

export function getHealth(): Promise<HealthData> {
  return request<HealthData>("/health");
}
