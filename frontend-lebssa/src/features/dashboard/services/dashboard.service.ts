import { apiRequest } from "@/lib/api-client";
import type { DashboardMetrics } from "@/types/admin";
import { parseDashboardMetrics } from "../schemas/dashboard.schema";

/** Dashboard & Analytics — statistiques Admin (lecture seule). */
export const dashboardService = {
  async metrics(signal?: AbortSignal): Promise<DashboardMetrics> {
    const payload = await apiRequest<unknown>("/dashboard/metrics", { signal });
    return parseDashboardMetrics(payload);
  },
};
