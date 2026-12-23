"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select";
import { Lock } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { useCart } from "@/features/cart/components/cart-provider";
import { toFieldErrors } from "@/features/auth/schemas/issues";
import { formatPrice } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { localizeColor } from "@/lib/color-label";
import { ApiError } from "@/lib/api-client";
import { cn, interpolate } from "@/lib/utils";
import type { User } from "@/types/auth";
import type { CheckoutInput, OrderDetail } from "@/types/orders";
import {
  createCheckoutSchema,
  createPaymentSchema,
  type CheckoutValues,
  type PaymentValues,
} from "../schemas/checkout.schema";
import { ALGERIAN_WILAYAS } from "../wilayas";
import { cartService } from "@/features/cart/services/cart.service";

const FORM_ID = "checkout-form";

export interface CheckoutFormProps {
  user: User;
  /** Commande créée (ou `null` si l'API ne renvoie pas de détail exploitable). */
  onPlaced: (order: OrderDetail | null) => void;
}

function readPlacedOrder(payload: unknown): OrderDetail | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const record = payload as Record<string, unknown>;
  const candidate = (record.order && typeof record.order === "object" ? record.order : record) as Record<
    string,
    unknown
  >;
  if (typeof candidate.id === "string" && typeof candidate.number === "string") {
    return candidate as unknown as OrderDetail;
  }
  return null;
}

/** Coordonnées, adresse de livraison et récapitulatif de commande. */
export function CheckoutForm({ user, onPlaced }: CheckoutFormProps) {
  const { dict, locale } = useI18n();
  const { cart, reload } = useCart();

  const [values, setValues] = useState<CheckoutValues>(() => ({
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: "",
    wilaya: "",
    address: "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [payment, setPayment] = useState<PaymentValues>({
    method: "card",
    cardholder: "",
    cardNumber: "",
    expiry: "",
    cvv: "",
  });

  const items = cart?.items ?? [];

  const setField =
    (field: keyof CheckoutValues) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = event.target.value;
      setValues((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => {
          const next = { ...prev };
          delete next[field];
          return next;
        });
      }
    };

  const setPaymentField =
    (field: Exclude<keyof PaymentValues, "method">) => (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      setPayment((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => {
          const next = { ...prev };
          delete next[field];
          return next;
        });
      }
    };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const schema = createCheckoutSchema({
      required: dict.common.required,
      email: dict.auth.errors.email,
      phone: dict.auth.errors.phone,
      tooLong: dict.checkout.errors.tooLong,
    });
    const parsed = schema.safeParse(values);
    const parsedPayment = createPaymentSchema({
      required: dict.common.required,
      tooLong: dict.checkout.errors.tooLong,
      cardNumber: dict.checkout.errors.cardNumber,
      expiry: dict.checkout.errors.expiry,
      cvv: dict.checkout.errors.cvv,
    }).safeParse(payment);

    if (!parsed.success || !parsedPayment.success) {
      const fieldErrors = {
        ...(parsed.success ? {} : toFieldErrors(parsed.error)),
        ...(parsedPayment.success ? {} : toFieldErrors(parsedPayment.error)),
      };
      setErrors(fieldErrors);
      const firstKey = Object.keys(fieldErrors)[0];
      if (firstKey) {
        const node = document.getElementById(`checkout-${firstKey}`);
        node?.focus();
        node?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const { firstName, lastName, email, phone, wilaya, address } = parsed.data;
      const input: CheckoutInput = {
        contactFirstName: firstName,
        contactLastName: lastName,
        contactEmail: email,
        contactPhone: phone,
        shippingRecipientName: `${firstName} ${lastName}`.trim(),
        shippingPhone: phone,
        shippingLine1: address,
        shippingCity: wilaya,
        shippingCountry: "Algérie",
      };
      const payload = await cartService.checkout(input);
      reload();
      onPlaced(readPlacedOrder(payload));
    } catch (error) {
      if (ApiError.isApiError(error) && error.code === "RATE_LIMITED") {
        setFormError(dict.auth.errors.rateLimited);
      } else if (ApiError.isApiError(error) && error.code === "NETWORK_ERROR") {
        setFormError(dict.state.error.body);
      } else {
        setFormError(`${dict.checkout.error.title} ${dict.checkout.error.body}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const addressLines = [
    `${values.firstName} ${values.lastName}`.trim(),
    values.address,
    values.wilaya,
    dict.checkout.fields.algeria,
  ].filter((line) => line.trim().length > 0);

  const wilayaOptions = [
    { value: "", label: dict.checkout.placeholders.wilaya },
    ...ALGERIAN_WILAYAS.map((name, index) => ({
      value: name,
      label: `${String(index + 1).padStart(2, "0")} — ${name}`,
    })),
  ];

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-12 lg:col-span-7">
        <fieldset className="space-y-2">
          <legend className="eyebrow text-ink-muted">01 — {dict.checkout.contact.title}</legend>
          <div className="grid gap-x-6 gap-y-6 pt-4 sm:grid-cols-2">
            <Field
              id="checkout-firstName"
              label={dict.checkout.fields.firstName}
              autoComplete="given-name"
              value={values.firstName}
              onChange={setField("firstName")}
              error={errors.firstName}
            />
            <Field
              id="checkout-lastName"
              label={dict.checkout.fields.lastName}
              autoComplete="family-name"
              value={values.lastName}
              onChange={setField("lastName")}
              error={errors.lastName}
            />
            <Field
              id="checkout-email"
              label={dict.checkout.fields.email}
              type="email"
              inputMode="email"
              dir="ltr"
              autoComplete="email"
              placeholder={dict.checkout.placeholders.email}
              value={values.email}
              onChange={setField("email")}
              error={errors.email}
            />
            <Field
              id="checkout-phone"
              label={dict.checkout.fields.phone}
              type="tel"
              inputMode="tel"
              dir="ltr"
              autoComplete="tel"
              placeholder={dict.checkout.placeholders.phone}
              value={values.phone}
              onChange={setField("phone")}
              error={errors.phone}
            />
          </div>
        </fieldset>

        <fieldset className="space-y-2 border-t border-line pt-10">
          <legend className="eyebrow text-ink-muted">02 — {dict.checkout.shipping.title}</legend>
          <div className="grid gap-x-6 gap-y-6 pt-4 sm:grid-cols-2">
            <SelectField
              id="checkout-wilaya"
              label={dict.checkout.fields.wilaya}
              value={values.wilaya}
              onChange={setField("wilaya")}
              error={errors.wilaya}
              options={wilayaOptions}
            />
            <Field
              id="checkout-address"
              label={dict.checkout.fields.line1}
              autoComplete="street-address"
              placeholder={dict.checkout.placeholders.line1}
              maxLength={200}
              value={values.address}
              onChange={setField("address")}
              error={errors.address}
              containerClassName="sm:col-span-2"
            />
            <Field
              id="checkout-country"
              label={dict.checkout.fields.country}
              value={dict.checkout.fields.algeria}
              readOnly
              className="text-ink-muted"
              containerClassName="sm:col-span-2"
            />
          </div>
        </fieldset>

        <fieldset className="space-y-2 border-t border-line pt-10">
          <legend className="eyebrow text-ink-muted">03 — {dict.checkout.payment.title}</legend>
          <div
            role="radiogroup"
            aria-label={dict.checkout.payment.method}
            className="flex flex-wrap gap-2 pt-4"
          >
            <PaymentMethodTab
              selected={payment.method === "card"}
              onClick={() => setPayment((prev) => ({ ...prev, method: "card" }))}
            >
              {dict.checkout.payment.card}
            </PaymentMethodTab>
            <PaymentMethodTab
              selected={payment.method === "cash"}
              onClick={() => setPayment((prev) => ({ ...prev, method: "cash" }))}
            >
              {dict.checkout.payment.cash}
            </PaymentMethodTab>
          </div>
          {payment.method === "card" ? (
            <div className="grid gap-x-6 gap-y-6 pt-4 sm:grid-cols-2">
              <Field
                id="checkout-cardholder"
                label={dict.checkout.payment.cardholder}
                autoComplete="cc-name"
                value={payment.cardholder}
                onChange={setPaymentField("cardholder")}
                error={errors.cardholder}
                containerClassName="sm:col-span-2"
              />
              <Field
                id="checkout-cardNumber"
                label={dict.checkout.payment.number}
                dir="ltr"
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="0000 0000 0000 0000"
                maxLength={23}
                value={payment.cardNumber}
                onChange={setPaymentField("cardNumber")}
                error={errors.cardNumber}
                containerClassName="sm:col-span-2"
              />
              <Field
                id="checkout-expiry"
                label={dict.checkout.payment.expiry}
                dir="ltr"
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="MM/AA"
                maxLength={5}
                value={payment.expiry}
                onChange={setPaymentField("expiry")}
                error={errors.expiry}
              />
              <Field
                id="checkout-cvv"
                label={dict.checkout.payment.cvv}
                type="password"
                dir="ltr"
                inputMode="numeric"
                autoComplete="cc-csc"
                maxLength={4}
                value={payment.cvv}
                onChange={setPaymentField("cvv")}
                error={errors.cvv}
              />
              <p className="text-xs leading-relaxed text-ink-muted sm:col-span-2">
                {dict.checkout.payment.note}
              </p>
            </div>
          ) : (
            <p className="pt-4 text-sm leading-relaxed text-ink-soft">
              {dict.checkout.payment.cashNote}
            </p>
          )}
        </fieldset>
      </form>

      <aside className="lg:col-span-5">
        <div className="border border-line bg-paper p-6 sm:p-8 lg:sticky lg:top-[calc(var(--header-h,76px)+2rem)]">
          <h2 className="display display-md text-ink">{dict.checkout.review.title}</h2>

          <ul className="mt-6 divide-y divide-line border-y border-line">
            {items.map((item) => {
              const lineTotal = (Number(item.variant.product.price) * item.quantity).toFixed(2);
              return (
                <li key={item.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-snug text-ink">
                      {item.variant.product.name}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {localizeColor(item.variant.color, locale)} · {item.variant.size} · ×{item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm tabular-nums text-ink">
                    {formatPrice(lineTotal, locale)}
                  </span>
                </li>
              );
            })}
          </ul>

          <dl className="mt-4 space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-sm text-ink-soft">{dict.cart.total}</dt>
              <dd className="text-xl font-semibold tabular-nums text-ink">
                {formatPrice(cart?.subtotal ?? "0", locale)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 grid gap-5 border-t border-line pt-6 text-xs leading-relaxed">
            <div>
              <p className="eyebrow text-ink-muted">{dict.checkout.review.shipTo}</p>
              {addressLines.length > 0 ? (
                <p className="mt-2 text-ink-soft">
                  {addressLines.map((line, index) => (
                    <span key={`${line}-${index}`} className="block">
                      {line}
                    </span>
                  ))}
                </p>
              ) : (
                <p className="mt-2 text-ink-faint">—</p>
              )}
            </div>
            <div>
              <p className="eyebrow text-ink-muted">{dict.checkout.review.contact}</p>
              <p className="mt-2 text-ink-soft">
                {[`${values.firstName} ${values.lastName}`.trim(), values.email, values.phone]
                  .filter((line) => line.length > 0)
                  .map((line, index) => (
                    <span key={`${line}-${index}`} className="block">
                      {line}
                    </span>
                  ))}
              </p>
            </div>
          </div>

          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            {dict.checkout.review.note}
          </p>

          {formError ? (
            <Alert tone="error" className="mt-5">
              {formError}
            </Alert>
          ) : null}

          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            size="lg"
            className="btn-shine mt-6 w-full"
            disabled={submitting || items.length === 0}
          >
            {submitting ? <Spinner /> : null}
            {submitting ? dict.checkout.review.placing : dict.checkout.review.placeOrder}
          </Button>
        </div>
      </aside>
    </div>
  );
}

/** Message de succès : n° de commande quand l'API le fournit. */
export function orderNumberLabel(template: string, order: OrderDetail | null): string | null {
  return order?.number ? interpolate(template, { number: order.number }) : null;
}

function PaymentMethodTab({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "h-10 rounded-xs border px-4 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors duration-300",
        selected
          ? "border-ink bg-ink text-canvas"
          : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
