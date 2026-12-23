import { apiRequest } from "@/lib/api-client";
import type { Paginated } from "@/types/api";
import type {
  AdminProductListQuery,
  Product,
  ProductCreateInput,
  ProductListQuery,
  ProductUpdateInput,
} from "@/types/catalog";
import { parseProduct, parseProductList } from "../schemas/product.schema";

function buildProductQuery(query: AdminProductListQuery): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.category) params.set("category", query.category);
  if (query.sort) params.set("sort", query.sort);
  if (query.status) params.set("status", query.status);
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** Catalog — articles (`GET /api/products`, `GET /api/products/:id`, CRUD Admin, images Cloudinary). */
export const productsService = {
  /** Catalogue public (PUBLISHED uniquement). */
  async list(query: ProductListQuery = {}, signal?: AbortSignal): Promise<Paginated<Product>> {
    const payload = await apiRequest<unknown>(`/products${buildProductQuery(query)}`, { signal });
    return parseProductList(payload);
  },

  /** Catalogue Admin : `status=all` inclut brouillons et archivés (honoré pour un Admin connecté). */
  async listAdmin(
    query: AdminProductListQuery = {},
    signal?: AbortSignal,
  ): Promise<Paginated<Product>> {
    const payload = await apiRequest<unknown>(`/products${buildProductQuery(query)}`, { signal });
    return parseProductList(payload);
  },

  async get(slugOrId: string, signal?: AbortSignal): Promise<Product> {
    const payload = await apiRequest<unknown>(`/products/${encodeURIComponent(slugOrId)}`, { signal });
    return parseProduct(payload);
  },

  async create(input: ProductCreateInput): Promise<Product> {
    return parseProduct(await apiRequest<unknown>("/products", { method: "POST", body: input }));
  },

  async update(id: string, input: ProductUpdateInput): Promise<Product> {
    return parseProduct(
      await apiRequest<unknown>(`/products/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: input,
      }),
    );
  },

  async remove(id: string): Promise<void> {
    await apiRequest<unknown>(`/products/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  /** Envoi multipart des images vers Cloudinary (via le Backend API). */
  async uploadImages(id: string, files: readonly File[]): Promise<Product> {
    const body = new FormData();
    for (const file of files) {
      body.append("images", file);
    }
    return parseProduct(
      await apiRequest<unknown>(`/products/${encodeURIComponent(id)}/images`, {
        method: "POST",
        body,
      }),
    );
  },

  async deleteImage(id: string, imageId: string): Promise<Product> {
    return parseProduct(
      await apiRequest<unknown>(
        `/products/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`,
        { method: "DELETE" },
      ),
    );
  },
};
