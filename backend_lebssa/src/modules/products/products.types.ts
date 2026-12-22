// Catalog — types du module products.
export type ProductStatusValue = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface CategoryRefDto {
  id: string;
  name: string;
  slug: string;
}

export interface ProductImageDto {
  id: string;
  url: string;
  alt: string | null;
  position: number;
}

export interface ProductVariantDto {
  id: string;
  size: string;
  color: string;
  sku: string | null;
  stock: number;
  isActive: boolean;
}

export interface ProductDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: string;
  status: ProductStatusValue;
  category: CategoryRefDto | null;
  images: ProductImageDto[];
  variants: ProductVariantDto[];
  createdAt: string;
}
