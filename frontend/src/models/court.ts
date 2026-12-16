// Mirrors the API schemas CourtRead / CourtCreate (backend/app/schemas/court.py)
export type SurfaceType = "Indoor" | "Outdoor" | "Panoramic";

export interface Court {
  id: number;
  name: string;
  surface_type: SurfaceType;
  hourly_rate: number;
  is_active: boolean;
  image_url: string | null;
}

export type CourtInput = Omit<Court, "id">;
