// Cart & Checkout — schémas Zod du module cart (panier + confirmation de commande).
import { z } from "zod";

const quantitySchema = z.number().int().min(1).max(99);

export const addCartItemSchema = z.strictObject({
  variantId: z.uuid(),
  quantity: quantitySchema,
});

export const updateCartItemSchema = z.strictObject({
  quantity: quantitySchema,
});

export const cartItemParamSchema = z.object({ itemId: z.uuid() });

const nameSchema = z
  .string()
  .trim()
  .min(1, "This field is required")
  .max(100, "This field must be at most 100 characters");

// Même motif que le formulaire frontend (chiffres, espaces, + ( ) . -, 7 à 20 caractères).
const PHONE_PATTERN = /^\+?[0-9][0-9\s().-]{6,19}$/;
const phoneSchema = z
  .string()
  .trim()
  .min(1, "This field is required")
  .pipe(z.string().regex(PHONE_PATTERN, "Invalid phone number"));

const emailSchema = z
  .string()
  .trim()
  .max(254, "Email must be at most 254 characters")
  .transform((value) => value.toLowerCase())
  .pipe(z.email("Invalid email address"));

export const checkoutSchema = z.strictObject({
  contactFirstName: nameSchema,
  contactLastName: nameSchema,
  contactEmail: emailSchema,
  contactPhone: phoneSchema,
  shippingRecipientName: nameSchema,
  shippingPhone: phoneSchema,
  shippingLine1: z.string().trim().min(1, "This field is required").max(200),
  shippingLine2: z.string().trim().max(200).optional(),
  shippingCity: z.string().trim().min(1, "This field is required").max(100),
  shippingPostalCode: z.string().trim().max(20).optional(),
  shippingCountry: z.string().trim().min(1, "This field is required").max(100),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type CartItemParam = z.infer<typeof cartItemParamSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
