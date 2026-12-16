import type { DashboardStats } from "../models/stats";
import { apiClient } from "./apiClient";

export const statsService = {
  dashboard: () => apiClient.get<DashboardStats>("/api/stats/dashboard"),
};
