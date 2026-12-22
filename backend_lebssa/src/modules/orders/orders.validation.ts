// Order Management — schémas Zod du module orders.
import { z } from "zod";

export const orderStatusSchema = z.enum(["CONFIRMED", "DISPATCHED", "DELIVERED", "CANCELLED"]);

const noteSchema = z.string().trim().max(500, "Note must be at most 500 characters");

export const updateOrderStatusSchema = z.strictObject({
  status: orderStatusSchema,
  note: noteSchema.optional(),
});

export const dispatchOrderSchema = z.strictObject({
  deliveryDriverId: z.uuid(),
});

export const deliveryUpdateSchema = z.strictObject({
  note: noteSchema.optional(),
});

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type DispatchOrderInput = z.infer<typeof dispatchOrderSchema>;
export type DeliveryUpdateInput = z.infer<typeof deliveryUpdateSchema>;
