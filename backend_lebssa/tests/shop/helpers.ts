// Helpers des tests Cart & Checkout / Order Management / Inventory.
import type { Express } from "express";
import request from "supertest";
import { env } from "../../src/config/env";
import { prisma } from "../../src/config/database";
import type { UserRole } from "../../src/modules/auth/auth.types";
import { createSession, createUser, nextTestIp } from "../auth/helpers";
import { createCategoryRecord, createProductRecord } from "../catalog/helpers";

export { createCategoryRecord, createProductRecord, publicRequest, resetDatabase, sessionFor } from "../catalog/helpers";

/** Crée un compte du rôle demandé, ouvre une session et renvoie l'utilisateur + le Cookie. */
export async function accountSession(
  app: Express,
  role: UserRole,
): Promise<{ user: { id: string; email: string }; cookie: string }> {
  const user = await createUser({ role });
  const session = await createSession(app, user.email);
  return {
    user: { id: user.id, email: user.email },
    cookie: `${session.accessCookie}; ${session.refreshCookie}`,
  };
}

/** Ajoute une variante au panier puis confirme la commande (parcours réel). */
export async function placeOrder(
  app: Express,
  cookie: string,
  lines: readonly { variantId: string; quantity: number }[],
) {
  for (const line of lines) {
    const added = await apiRequest(app, "post", "/api/cart/items", { cookie }).send(line);
    if (added.status !== 200) {
      throw new Error(`Add to cart failed: ${added.status} ${JSON.stringify(added.body)}`);
    }
  }
  return apiRequest(app, "post", "/api/cart/checkout", { cookie }).send(CHECKOUT_BODY);
}

export function apiRequest(
  app: Express,
  method: "post" | "patch" | "delete",
  path: string,
  options: { cookie?: string } = {},
) {
  const req = request(app)
    [method](path)
    .set("Origin", env.CORS_ORIGIN)
    .set("X-Forwarded-For", nextTestIp());
  if (options.cookie) {
    req.set("Cookie", options.cookie);
  }
  return req;
}

export function getWithCookie(app: Express, path: string, cookie?: string) {
  const req = request(app).get(path).set("X-Forwarded-For", nextTestIp());
  if (cookie) {
    req.set("Cookie", cookie);
  }
  return req;
}

export interface CatalogFixture {
  categoryId: string;
  productId: string;
  productSlug: string;
  mediumVariantId: string;
  largeVariantId: string;
}

/** Catégorie + article PUBLISHED à 120.50 avec deux variantes (M : 5, L : 2) et une image. */
export async function createCatalogFixture(): Promise<CatalogFixture> {
  const category = await createCategoryRecord({ name: "Sweats", slug: `sweats-${Date.now()}` });
  const product = await createProductRecord(category.id, {
    name: "Sweat écru",
    slug: `sweat-ecru-${Date.now()}`,
    price: "120.50",
  });
  const medium = await prisma.productVariant.create({
    data: { productId: product.id, size: "M", color: "Écru", stock: 5, sku: `MED-${product.id}` },
  });
  const large = await prisma.productVariant.create({
    data: { productId: product.id, size: "L", color: "Écru", stock: 2, sku: `LAR-${product.id}` },
  });
  await prisma.productImage.create({
    data: {
      productId: product.id,
      url: "https://res.cloudinary.com/test-cloud/image/upload/sweat.png",
      cloudinaryPublicId: "sweat",
      position: 0,
    },
  });

  return {
    categoryId: category.id,
    productId: product.id,
    productSlug: product.slug,
    mediumVariantId: medium.id,
    largeVariantId: large.id,
  };
}

export const CHECKOUT_BODY = {
  contactFirstName: "Amina",
  contactLastName: "Diallo",
  contactEmail: "Amina@Example.com",
  contactPhone: "+212 600 000000",
  shippingRecipientName: "Amina Diallo",
  shippingPhone: "+212 600 000000",
  shippingLine1: "12 rue des Orangers",
  shippingLine2: "Appt 3",
  shippingCity: "Casablanca",
  shippingPostalCode: "20000",
  shippingCountry: "Maroc",
};

export function cartCookieFrom(response: { headers: unknown }): string {
  const headers = (response.headers as Record<string, unknown>)["set-cookie"];
  const list = Array.isArray(headers) ? headers : typeof headers === "string" ? [headers] : [];
  const cookie = list.find((header) => String(header).startsWith("lebassti_cart="));
  if (!cookie) {
    throw new Error("Expected a lebassti_cart cookie");
  }
  return String(cookie).split(";")[0] ?? "";
}
