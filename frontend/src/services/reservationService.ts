import type {
  ReservationCreate,
  ReservationDetail,
  ReservationFilters,
  ReservationStatus,
  ReservationUpdate,
} from "../models/reservation";
import type { ScoreResult } from "../models/score";
import { apiClient, toQueryString } from "./apiClient";

export const reservationService = {
  list: (filters: ReservationFilters = {}) =>
    apiClient.get<ReservationDetail[]>(`/api/reservations${toQueryString({ ...filters })}`),
  get: (id: number) => apiClient.get<ReservationDetail>(`/api/reservations/${id}`),
  create: (data: ReservationCreate) => apiClient.post<ReservationDetail>("/api/reservations", data),
  update: (id: number, data: ReservationUpdate) => apiClient.put<ReservationDetail>(`/api/reservations/${id}`, data),
  changeStatus: (id: number, status: Exclude<ReservationStatus, "Pending">) =>
    apiClient.patch<ReservationDetail>(`/api/reservations/${id}/status`, { status }),
  remove: (id: number) => apiClient.delete(`/api/reservations/${id}`),
  getScore: (id: number) => apiClient.get<ScoreResult>(`/api/reservations/${id}/score`),
};
