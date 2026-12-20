// Mirrors backend/app/schemas/reservation.py and booking.py
import type { SurfaceType } from "./court";

export type ReservationStatus = "Pending" | "Confirmed" | "Cancelled" | "Completed";

export interface ReservationDetail {
  id: number;
  client: { id: number; first_name: string; last_name: string; email: string; phone: string };
  court: { id: number; name: string; surface_type: SurfaceType; hourly_rate: number };
  promo_code: string | null;
  booking_date: string; // "YYYY-MM-DD"
  start_time: string; // "HH:MM"
  end_time: string; // "HH:MM"
  duration_hours: number;
  total_price: number;
  status: ReservationStatus;
  created_at: string;
}

export interface ReservationCreate {
  client_id: number;
  court_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  promo_code: string | null;
  status: "Pending" | "Confirmed";
}

export interface ReservationUpdate {
  court_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: ReservationStatus;
}

export interface ReservationFilters {
  status?: ReservationStatus | "";
  court_id?: number | "";
  date?: string;
  q?: string;
}

export interface BookingCreate {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  court_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  promo_code: string | null;
}

export interface BookingResult {
  reservation: ReservationDetail;
  duration_hours: number;
  base_price: number;
  discount_percent: number;
  discount_amount: number;
  total_price: number;
  message: string;
}
