/**
 * Keeps the staff session token in the browser (localStorage), so that a reload or a new
 * tab stays logged in. The token expires on the server after 8 hours anyway.
 */
const KEY = "padelpro_staff_token";

export const tokenStorage = {
  get: (): string | null => localStorage.getItem(KEY),
  save: (token: string) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
};
