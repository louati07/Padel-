import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Admin } from "../models/admin";
import { authService } from "../services/authService";
import { tokenStorage } from "../services/tokenStorage";

interface AuthState {
  admin: Admin | null; // the logged-in staff account, or null
  checking: boolean; // true while the saved token is being checked at startup
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Gives every page access to the logged-in staff account (useAuth()). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [checking, setChecking] = useState(authService.hasToken());

  // A token saved by a previous visit: ask the API who it belongs to (GET /api/auth/me)
  useEffect(() => {
    if (!authService.hasToken()) return;
    authService
      .me()
      .then(setAdmin)
      .catch(() => tokenStorage.clear())
      .finally(() => setChecking(false));
  }, []);

  async function login(username: string, password: string) {
    setAdmin(await authService.login(username, password));
  }

  async function logout() {
    await authService.logout();
    setAdmin(null);
  }

  return <AuthContext.Provider value={{ admin, checking, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error("useAuth() must be used inside <AuthProvider>");
  return state;
}
