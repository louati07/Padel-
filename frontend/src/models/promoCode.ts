// Mirrors PromoCodeRead / PromoCodeCreate (backend/app/schemas/promo_code.py)
export interface PromoCode {
  id: number;
  code: string;
  discount_percent: number;
  winner_email: string;
  is_used: boolean;
}

export interface PromoCodeInput {
  code: string;
  discount_percent: number;
  winner_email: string;
}

export type PromoStatusFilter = "available" | "used";
