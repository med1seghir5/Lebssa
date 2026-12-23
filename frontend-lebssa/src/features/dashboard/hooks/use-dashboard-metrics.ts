"use client";

import { useCallback } from "react";
import { useResource, type ResourceState } from "@/hooks/use-resource";
import type { DashboardMetrics } from "@/types/admin";
import { dashboardService } from "../services/dashboard.service";

export function useDashboardMetrics(): ResourceState<DashboardMetrics> {
  const loader = useCallback(
    (signal: AbortSignal) => dashboardService.metrics(signal),
    [],
  );
  return useResource(loader, []);
}
