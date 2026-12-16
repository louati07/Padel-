import type { Client, ClientInput } from "../models/client";
import { apiClient, toQueryString } from "./apiClient";

export const clientService = {
  list: (search = "") => apiClient.get<Client[]>(`/api/clients${toQueryString({ q: search })}`),
  create: (data: ClientInput) => apiClient.post<Client>("/api/clients", data),
  update: (id: number, data: ClientInput) => apiClient.put<Client>(`/api/clients/${id}`, data),
  remove: (id: number) => apiClient.delete(`/api/clients/${id}`),
};
