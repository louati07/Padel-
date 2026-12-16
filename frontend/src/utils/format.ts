/** Display helpers (French formats). */

export function formatMoney(amount: number): string {
  return `${amount.toFixed(2)} TND`;
}

/** "2026-12-16" -> "16/12/2026" */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

/** 1.5 -> "1.5 h" */
export function formatHours(hours: number): string {
  return `${Number(hours.toFixed(2))} h`;
}

/** Today's date in local time as "YYYY-MM-DD" (value for <input type="date">). */
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Duration in hours between two "HH:MM" strings (0 if invalid). Used for the price preview only. */
export function hoursBetween(start: string, end: string): number {
  if (!start || !end) return 0;
  const [startH, startM] = start.split(":").map(Number);
  const [endH, endM] = end.split(":").map(Number);
  const minutes = endH * 60 + endM - (startH * 60 + startM);
  return minutes > 0 ? minutes / 60 : 0;
}

export const SURFACE_LABELS: Record<string, string> = {
  Indoor: "Intérieur",
  Outdoor: "Extérieur",
  Panoramic: "Panoramique",
};
