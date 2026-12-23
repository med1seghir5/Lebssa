import { apiRequest } from "@/lib/api-client";
import type { UsersPage } from "@/types/admin";
import type { User, UserRole } from "@/types/auth";
import { parseUser, parseUsersPage } from "../schemas/users.schema";

export interface UsersListQuery {
  search?: string;
  role?: UserRole;
  page?: number;
  pageSize?: number;
}

export interface CreateUserPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserPayload {
  firstName: string;
  lastName: string;
  email: string;
}

/** Auth & Roles — comptes, rôles & permissions (`/api/users`, Admin). */
export const usersService = {
  async list(query: UsersListQuery = {}, signal?: AbortSignal): Promise<UsersPage> {
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.role) params.set("role", query.role);
    if (query.page) params.set("page", String(query.page));
    if (query.pageSize) params.set("pageSize", String(query.pageSize));
    const suffix = params.toString();
    const payload = await apiRequest<unknown>(`/users${suffix ? `?${suffix}` : ""}`, { signal });
    return parseUsersPage(payload);
  },

  async create(input: CreateUserPayload): Promise<User> {
    const payload = await apiRequest<unknown>("/users", { method: "POST", body: input });
    return parseUser(payload);
  },

  async update(id: string, input: UpdateUserPayload): Promise<User> {
    const payload = await apiRequest<unknown>(`/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    });
    return parseUser(payload);
  },

  async updateRole(id: string, role: UserRole): Promise<User> {
    const payload = await apiRequest<unknown>(`/users/${encodeURIComponent(id)}/role`, {
      method: "PATCH",
      body: { role },
    });
    return parseUser(payload);
  },

  async remove(id: string): Promise<void> {
    await apiRequest<unknown>(`/users/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
};
