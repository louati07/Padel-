// Mirrors DashboardStats (backend/app/schemas/stats.py)
export interface DayCount {
  date: string;
  count: number;
}

export interface DashboardStats {
  total_today: number;
  confirmed_today: number;
  pending_today: number;
  revenue_today: number;
  revenue_month: number;
  total_clients: number;
  active_courts: number;
  last_7_days: DayCount[];
  month_by_status: Record<string, number>; // {"Pending": 3, "Confirmed": 5, ...}
}
