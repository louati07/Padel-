// Mirrors ClientRead / ClientCreate (backend/app/schemas/client.py)
export interface Client {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  created_at: string;
}

export type ClientInput = Omit<Client, "id" | "created_at">;
