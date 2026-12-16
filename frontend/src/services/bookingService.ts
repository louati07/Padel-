import type { BookingCreate, BookingResult } from "../models/reservation";
import { apiClient } from "./apiClient";

export const bookingService = {
  create: (data: BookingCreate) => apiClient.post<BookingResult>("/api/bookings", data),
};
