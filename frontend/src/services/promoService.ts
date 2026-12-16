import type { PromoCode, PromoCodeInput, PromoStatusFilter } from "../models/promoCode";
import { apiClient, toQueryString } from "./apiClient";

export const promoService = {
  list: (status: PromoStatusFilter | "" = "", search = "") =>
    apiClient.get<PromoCode[]>(`/api/promo-codes${toQueryString({ status, q: search })}`),
  create: (data: PromoCodeInput) => apiClient.post<PromoCode>("/api/promo-codes", data),
  setUsed: (id: number, isUsed: boolean) => apiClient.patch<PromoCode>(`/api/promo-codes/${id}`, { is_used: isUsed }),
  remove: (id: number) => apiClient.delete(`/api/promo-codes/${id}`),
};
