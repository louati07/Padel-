// Mirrors backend/app/schemas/contact_message.py
export interface ContactMessageInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactMessage extends ContactMessageInput {
  id: number;
  created_at: string; // ISO date-time
}
