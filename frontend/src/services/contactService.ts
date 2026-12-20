import type { ContactMessage, ContactMessageInput } from "../models/contactMessage";
import { apiClient } from "./apiClient";

export const contactService = {
  send: (data: ContactMessageInput) => apiClient.post<ContactMessage>("/api/contact-messages", data),
  list: () => apiClient.get<ContactMessage[]>("/api/contact-messages"),
  remove: (id: number) => apiClient.delete(`/api/contact-messages/${id}`),
};
