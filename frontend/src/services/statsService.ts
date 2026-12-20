import type { DashboardStats, TopClient } from "../models/stats";
import { apiClient } from "./apiClient";

export const statsService = {
  dashboard: () => apiClient.get<DashboardStats>("/api/stats/dashboard"),
  topClients: (limit = 5) => apiClient.get<TopClient[]>(`/api/stats/top-clients?limit=${limit}`),
};
