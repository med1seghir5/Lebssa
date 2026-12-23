"use client";

import { useCallback } from "react";
import { useResource, type ResourceState } from "@/hooks/use-resource";
import type { UsersPage } from "@/types/admin";
import { usersService, type UsersListQuery } from "../services/users.service";

/** Comptes & rôles paginés (Admin) : recherche, filtre de rôle, pagination. */
export function useAdminUsers(
  query: UsersListQuery,
  enabled = true,
): ResourceState<UsersPage> {
  const { search, role, page, pageSize } = query;
  const loader = useCallback(
    (signal: AbortSignal) => usersService.list({ search, role, page, pageSize }, signal),
    [search, role, page, pageSize],
  );
  return useResource(loader, [search, role, page, pageSize], enabled);
}
