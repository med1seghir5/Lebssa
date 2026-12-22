// Helpers des tests Catalog (catégories + articles).
import assert from "node:assert/strict";
import type { Express } from "express";
import request from "supertest";
import { env } from "../../src/config/env";
import { prisma } from "../../src/config/database";
import type { UserRole } from "../../src/modules/auth/auth.types";
import { createSession, createUser, nextTestIp } from "../auth/helpers";
import { resetDatabase } from "../setup/database";

export { resetDatabase };

export async function sessionFor(app: Express, role: UserRole): Promise<string> {
  const email = `${role.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  await createUser({ email, role });
  const session = await createSession(app, email);
  return `${session.accessCookie}; ${session.refreshCookie}`;
}

export function adminRequest(
  app: Express,
  method: "post" | "patch" | "delete",
  path: string,
  cookie?: string,
) {
  const req = request(app)
    [method](path)
    .set("Origin", env.CORS_ORIGIN)
    .set("X-Forwarded-For", nextTestIp());
  if (cookie) {
    req.set("Cookie", cookie);
  }
  return req;
}

export function publicRequest(app: Express, path: string, cookie?: string) {
  const req = request(app).get(path).set("X-Forwarded-For", nextTestIp());
  if (cookie) {
    req.set("Cookie", cookie);
  }
  return req;
}

export async function createCategoryRecord(
  overrides: Partial<{
    name: string;
    slug: string;
    description: string | null;
    parentId: string | null;
    isVisible: boolean;
    position: number;
  }> = {},
) {
  const suffix = Math.random().toString(36).slice(2, 10);
  return prisma.category.create({
    data: {
      name: overrides.name ?? `Category ${suffix}`,
      slug: overrides.slug ?? `category-${suffix}`,
      description: overrides.description ?? null,
      parentId: overrides.parentId ?? null,
      isVisible: overrides.isVisible ?? true,
      position: overrides.position ?? 0,
    },
  });
}

export async function createProductRecord(
  categoryId: string,
  overrides: Partial<{
    name: string;
    slug: string;
    description: string | null;
    price: string;
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    createdAt: Date;
  }> = {},
) {
  const suffix = Math.random().toString(36).slice(2, 10);
  return prisma.product.create({
    data: {
      name: overrides.name ?? `Product ${suffix}`,
      slug: overrides.slug ?? `product-${suffix}`,
      description: overrides.description ?? null,
      price: overrides.price ?? "100.00",
      categoryId,
      status: overrides.status ?? "PUBLISHED",
      ...(overrides.createdAt ? { createdAt: overrides.createdAt } : {}),
    },
  });
}

// Image PNG 1×1 valide (buffer minimal) pour les tests d'upload multipart.
export const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export function assertSuccess(body: unknown): asserts body is { success: true; data: unknown } {
  assert.equal((body as { success?: unknown }).success, true);
}
