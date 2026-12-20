import type { Admin, LoginResponse } from "../models/admin";
import { apiClient } from "./apiClient";
import { tokenStorage } from "./tokenStorage";

export const authService = {
  async login(username: string, password: string): Promise<Admin> {
    const result = await apiClient.post<LoginResponse>("/api/auth/login", { username, password });
    tokenStorage.save(result.token);
    return result.admin;
  },
  async logout(): Promise<void> {
    try {
      await apiClient.post<void>("/api/auth/logout", {});
    } finally {
      tokenStorage.clear(); // logged out locally even if the server is unreachable
    }
  },
  me: () => apiClient.get<Admin>("/api/auth/me"),
  hasToken: () => tokenStorage.get() !== null,
};
