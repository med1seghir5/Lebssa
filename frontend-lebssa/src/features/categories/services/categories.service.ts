import { apiRequest } from "@/lib/api-client";
import type { Category, CategoryCreateInput, CategoryUpdateInput } from "@/types/catalog";
import { parseCategory, parseCategoryList } from "../schemas/category.schema";

/** Catalog — catégories (`GET /api/categories`, `GET /api/categories/:id`, CRUD Admin). */
export const categoriesService = {
  async list(signal?: AbortSignal): Promise<Category[]> {
    const payload = await apiRequest<unknown>("/categories", { signal });
    return parseCategoryList(payload);
  },

  /** Admin : inclut les catégories masquées (`includeHidden` honoré côté API pour un Admin). */
  async listAdmin(signal?: AbortSignal): Promise<Category[]> {
    const payload = await apiRequest<unknown>("/categories?includeHidden=true", { signal });
    return parseCategoryList(payload);
  },

  async get(idOrSlug: string, signal?: AbortSignal): Promise<Category> {
    const payload = await apiRequest<unknown>(`/categories/${encodeURIComponent(idOrSlug)}`, {
      signal,
    });
    return parseCategory(payload);
  },

  async create(input: CategoryCreateInput): Promise<Category> {
    const payload = await apiRequest<unknown>("/categories", { method: "POST", body: input });
    return parseCategory(payload);
  },

  async update(id: string, input: CategoryUpdateInput): Promise<Category> {
    const payload = await apiRequest<unknown>(`/categories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    });
    return parseCategory(payload);
  },

  async remove(id: string): Promise<void> {
    await apiRequest<unknown>(`/categories/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
};
