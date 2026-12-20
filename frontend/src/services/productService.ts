import type { Product, ProductInput } from "../models/product";
import { apiClient, toQueryString } from "./apiClient";

export const productService = {
  list: (activeOnly = false) => apiClient.get<Product[]>(`/api/products${toQueryString({ active: activeOnly ? true : undefined })}`),
  create: (data: ProductInput) => apiClient.post<Product>("/api/products", data),
  update: (id: number, data: ProductInput) => apiClient.put<Product>(`/api/products/${id}`, data),
  /** -1 = one item sold at the desk, +n = delivery received */
  changeStock: (id: number, quantity: number) => apiClient.patch<Product>(`/api/products/${id}/stock`, { quantity }),
  remove: (id: number) => apiClient.delete(`/api/products/${id}`),
};
