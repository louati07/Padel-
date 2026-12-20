// Mirrors backend/app/schemas/admin.py
export type AdminRole = "SuperAdmin" | "Receptionist";

export interface Admin {
  id: number;
  username: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
}

export interface LoginResponse {
  token: string;
  expires_at: string;
  admin: Admin;
}

export interface AdminCreate {
  username: string;
  password: string;
  role: AdminRole;
}

export interface AdminUpdate {
  role: AdminRole;
  is_active: boolean;
  password: string | null; // null = keep the current password
}

export const ROLE_LABELS: Record<AdminRole, string> = {
  SuperAdmin: "SuperAdmin",
  Receptionist: "Réceptionniste",
};
