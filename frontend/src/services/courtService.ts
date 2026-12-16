import type { Court, CourtInput } from "../models/court";
import { apiClient, toQueryString } from "./apiClient";

export const courtService = {
  list: (activeOnly = false) => apiClient.get<Court[]>(`/api/courts${toQueryString({ active: activeOnly ? true : undefined })}`),
  get: (id: number) => apiClient.get<Court>(`/api/courts/${id}`),
  create: (data: CourtInput) => apiClient.post<Court>("/api/courts", data),
  update: (id: number, data: CourtInput) => apiClient.put<Court>(`/api/courts/${id}`, data),
  remove: (id: number) => apiClient.delete(`/api/courts/${id}`),
};
