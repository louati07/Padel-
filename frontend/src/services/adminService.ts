import type { Admin, AdminCreate, AdminUpdate } from "../models/admin";
import { apiClient } from "./apiClient";

export const adminService = {
  list: () => apiClient.get<Admin[]>("/api/admins"),
  create: (data: AdminCreate) => apiClient.post<Admin>("/api/admins", data),
  update: (id: number, data: AdminUpdate) => apiClient.put<Admin>(`/api/admins/${id}`, data),
  remove: (id: number) => apiClient.delete(`/api/admins/${id}`),
};
