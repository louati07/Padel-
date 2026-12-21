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

/** Short description shown on court cards (same texts as the original site). */
export const SURFACE_DESCRIPTIONS: Record<string, string> = {
  Indoor: "Terrain couvert et climatisé, éclairage LED professionnel et parois vitrées. Idéal toute l'année.",
  Outdoor: "Terrain en plein air entouré d'espaces verts, à la lumière naturelle. Parfait pour jouer en journée.",
  Panoramic: "Terrain premium entièrement vitré à 360° avec une vue imprenable. L'expérience padel ultime.",
};

/** Photo of a court: its own image_url if set, otherwise the photo of its surface type. */
export function courtImage(court: { image_url: string | null; surface_type: string }): string {
  return court.image_url ?? `/images/court-${court.surface_type.toLowerCase()}.jpg`;
}

/** "2026-12-20T10:30:00" -> "20/12/2026 à 10:30" */
export function formatDateTime(isoDateTime: string): string {
  return `${formatDate(isoDateTime)} à ${isoDateTime.slice(11, 16)}`;
}

/** French labels of the reservation statuses. */
export const STATUS_LABELS: Record<string, string> = {
  Pending: "En attente",
  Confirmed: "Confirmée",
  Cancelled: "Annulée",
  Completed: "Terminée",
};

/** French labels of the shop categories (plural, used for filters and badges). */
export const CATEGORY_LABELS: Record<string, string> = {
  Racket: "Raquettes",
  Balls: "Balles",
  Grip: "Grips",
  Bag: "Sacs",
  Accessory: "Accessoires",
};

const CATEGORY_IMAGES: Record<string, string> = {
  Racket: "/images/store/racket-lime.webp",
  Balls: "/images/store/balls-tube.svg",
  Grip: "/images/store/grip.svg",
  Bag: "/images/store/bag.svg",
  Accessory: "/images/store/wristbands.svg",
};

/** Picture of a shop item: its own image_url if set, otherwise the illustration of its category. */
export function productImage(product: { image_url: string | null; category: string }): string {
  return product.image_url ?? CATEGORY_IMAGES[product.category];
}

/** At or below this quantity the stock is shown as "low". */
export const LOW_STOCK = 3;

/** Stock label and colour: out of stock, low stock or available. */
export function stockStatus(stock: number): { label: string; tone: "out" | "low" | "ok" } {
  if (stock === 0) return { label: "Rupture de stock", tone: "out" };
  if (stock <= LOW_STOCK) return { label: `Plus que ${stock} en stock`, tone: "low" };
  return { label: "En stock", tone: "ok" };
}
