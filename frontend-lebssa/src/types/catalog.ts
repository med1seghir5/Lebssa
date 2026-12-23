/**
 * Types du catalogue — miroir des modèles Prisma `Product`, `ProductVariant`,
 * `ProductImage`, `Category`. Les montants sont des chaînes décimales (« 199.90 »).
 */

export type ProductStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface ProductImage {
  id: string;
  url: string;
  alt: string | null;
  position: number;
}

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  sku: string | null;
  stock: number;
  isActive: boolean;
}

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: string;
  status: ProductStatus;
  category: CategoryRef | null;
  images: ProductImage[];
  variants: ProductVariant[];
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  isVisible: boolean;
  position: number;
}

export type ProductSort = "newest" | "price-asc" | "price-desc" | "name-asc";

export interface ProductListQuery {
  search?: string;
  category?: string;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}

/** Requête du catalogue Admin : `status=all` inclut brouillons et archivés. */
export interface AdminProductListQuery extends ProductListQuery {
  status?: ProductStatus | "all";
}

export interface CategoryCreateInput {
  name: string;
  slug?: string;
  description?: string | null;
  parentId?: string | null;
  isVisible?: boolean;
  position?: number;
}

export type CategoryUpdateInput = Partial<CategoryCreateInput>;

export interface ProductVariantInput {
  size: string;
  color: string;
  sku?: string | null;
  stock?: number;
  isActive?: boolean;
}

export interface ProductCreateInput {
  name: string;
  slug?: string;
  description?: string | null;
  price: string;
  categoryId: string;
  status?: ProductStatus;
  variants?: ProductVariantInput[];
}

export interface ProductUpdateInput {
  name?: string;
  slug?: string;
  description?: string | null;
  price?: string;
  categoryId?: string;
  status?: ProductStatus;
}
