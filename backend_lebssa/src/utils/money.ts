// Montants monétaires — toujours en `Prisma.Decimal`, jamais en flottant.
import { Prisma } from "../generated/prisma/client";

export type Money = Prisma.Decimal;

const MONEY_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

export function isMoneyString(value: string): boolean {
  return MONEY_PATTERN.test(value.trim());
}

/** Convertit une chaîne déjà validée en `Decimal`. */
export function toMoney(value: string): Money {
  return new Prisma.Decimal(value.trim());
}

export function multiplyMoney(amount: Money, quantity: number): Money {
  return amount.mul(quantity);
}

export function sumMoney(values: readonly Money[]): Money {
  return values.reduce((total, value) => total.add(value), new Prisma.Decimal(0));
}

/** Sérialisation canonique dans les DTO : chaîne à deux décimales (« 199.90 »). */
export function formatMoney(amount: Money): string {
  return amount.toFixed(2);
}
