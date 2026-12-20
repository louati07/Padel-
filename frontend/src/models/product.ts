// Mirrors the API schemas ProductRead / ProductCreate (backend/app/schemas/product.py)
export type ProductCategory = "Racket" | "Balls" | "Grip" | "Bag" | "Accessory";

export interface Product {
  id: number;
  name: string;
  category: ProductCategory;
  description: string;
  price: number;
  stock: number;
  is_active: boolean; // false = hidden from the public shop
  image_url: string | null;
}

export type ProductInput = Omit<Product, "id">;

export const PRODUCT_CATEGORIES: ProductCategory[] = ["Racket", "Balls", "Grip", "Bag", "Accessory"];

/** Display order: by category (rackets first, as above), then cheapest first. */
export function byCategoryThenPrice(a: Product, b: Product): number {
  return PRODUCT_CATEGORIES.indexOf(a.category) - PRODUCT_CATEGORIES.indexOf(b.category) || a.price - b.price;
}
