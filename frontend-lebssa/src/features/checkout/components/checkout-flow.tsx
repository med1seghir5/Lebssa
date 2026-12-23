"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { buttonClassName } from "@/components/ui/button";
import { ArrowEnd } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/ui/state-panel";
import { LoginForm } from "@/features/auth/components/login-form";
import { RegisterForm } from "@/features/auth/components/register-form";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useCart } from "@/features/cart/components/cart-provider";
import { formatPrice } from "@/i18n/format";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { localizeColor } from "@/lib/color-label";
import { cn, interpolate } from "@/lib/utils";
import type { OrderDetail } from "@/types/orders";
import { CheckoutForm } from "./checkout-form";

type AuthMode = "login" | "register";

/**
 * Parcours de commande : panier → compte obligatoire → coordonnées & adresse →
 * confirmation → e-mail → suivi. La session est vérifiée par le Backend API.
 */
export function CheckoutFlow() {
  const { dict, locale } = useI18n();
  const { user, status: authStatus } = useAuth();
  const { cart, status: cartStatus, reload } = useCart();
  const [placed, setPlaced] = useState<OrderDetail | null | undefined>(undefined);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const resetOnHide = useRef(false);

  const handlePlaced = (order: OrderDetail | null) => {
    resetOnHide.current = true;
    setPlaced(order);
  };

  // cacheComponents garde cette page montée (Activity) : sans ce reset, l’écran
  // de confirmation resterait affiché au retour sur /checkout et bloquerait la
  // commande suivante.
  useLayoutEffect(() => {
    return () => {
      if (resetOnHide.current) {
        resetOnHide.current = false;
        setPlaced(undefined);
      }
    };
  }, []);

  const placedNow = placed !== undefined;
  const items = cart?.items ?? [];
  const currentStep = placedNow ? 4 : !user ? 1 : 2;

  const steps = [dict.checkout.steps.account, dict.checkout.steps.details, dict.checkout.steps.review];

  let body: ReactNode;

  if (placedNow) {
    body = <SuccessView order={placed} />;
  } else if (authStatus === "loading" || cartStatus === "loading") {
    body = <CheckoutSkeleton label={dict.cart.loading} />;
  } else if (cartStatus === "ready" && items.length === 0) {
    body = (
      <StatePanel
        framed={false}
        eyebrow={dict.cart.eyebrow}
        title={dict.checkout.empty.title}
        body={dict.checkout.empty.body}
        action={<LinkButton href={localePath(locale, "/products")}>{dict.checkout.empty.cta}</LinkButton>}
      />
    );
  } else if (items.length === 0) {
    body = (
      <StatePanel
        framed={false}
        role="alert"
        eyebrow={dict.cart.eyebrow}
        title={dict.cart.error.load}
        body={dict.state.error.body}
        action={
          <button type="button" onClick={reload} className={buttonClassName({ variant: "outline" })}>
            {dict.common.retry}
          </button>
        }
      />
    );
  } else if (!user) {
    body = <AccountStep mode={authMode} onModeChange={setAuthMode} />;
  } else {
    body = <CheckoutForm user={user} onPlaced={handlePlaced} />;
  }

  return (
    <section aria-labelledby="checkout-title" className="bg-canvas">
      <div className="shell pt-10 pb-24 lg:pt-14 lg:pb-32">
        <p className="eyebrow text-ink-muted">{dict.checkout.eyebrow}</p>
        <h1 id="checkout-title" className="display display-xl mt-5 text-ink">
          {dict.checkout.title}
        </h1>

        <ol aria-label={dict.checkout.eyebrow} className="mt-10 flex border-b border-line">
          {steps.map((label, index) => {
            const step = index + 1;
            const done = step < currentStep;
            const current = step === currentStep;
            return (
              <li
                key={label}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "-mb-px flex flex-1 items-baseline gap-2.5 border-b-2 pb-3 pe-3 sm:gap-3",
                  done || current || placedNow ? "border-ink" : "border-transparent",
                  current && "border-signal",
                )}
              >
                <span
                  className={cn(
                    "font-mono text-sm leading-none",
                    done || current || placedNow ? "text-ink" : "text-ink-faint",
                  )}
                >
                  {String(step).padStart(2, "0")}
                </span>
                <span
                  className={cn(
                    "truncate text-[10px] font-bold uppercase tracking-[0.16em]",
                    done || current || placedNow ? "text-ink" : "text-ink-faint",
                  )}
                >
                  {label}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-12">{body}</div>
      </div>
    </section>
  );
}

function ModeTab({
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
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        "h-9 rounded-xs px-4 font-mono text-[10px] font-medium uppercase tracking-[0.08em] transition-colors duration-300",
        selected ? "bg-ink text-canvas" : "text-ink-soft hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Étape compte : connexion ou création de compte, sans quitter le checkout. */
function AccountStep({ mode, onModeChange }: { mode: AuthMode; onModeChange: (mode: AuthMode) => void }) {
  const { dict, locale } = useI18n();
  const { cart } = useCart();
  const items = cart?.items ?? [];

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <div className="lg:col-span-7">
        <h2 className="display display-md max-w-lg text-ink">{dict.checkout.loginRequired.title}</h2>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-soft">
          {dict.checkout.loginRequired.body}
        </p>

        <div
          role="tablist"
          aria-label={dict.checkout.accountTitle}
          className="mt-8 inline-flex rounded-xs border border-line-strong bg-canvas p-1"
        >
          <ModeTab selected={mode === "login"} onClick={() => onModeChange("login")}>
            {dict.checkout.switchToLogin}
          </ModeTab>
          <ModeTab selected={mode === "register"} onClick={() => onModeChange("register")}>
            {dict.checkout.switchToRegister}
          </ModeTab>
        </div>

        <div className="mt-8 max-w-md">
          {mode === "login" ? <LoginForm embedded /> : <RegisterForm embedded />}
        </div>
      </div>

      <aside className="lg:col-span-5">
        <div className="border border-line bg-paper p-6 sm:p-8 lg:sticky lg:top-[calc(var(--header-h,76px)+2rem)]">
          <h2 className="eyebrow text-ink-muted">{dict.checkout.review.items}</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-ink">{item.variant.product.name}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {localizeColor(item.variant.color, locale)} · {item.variant.size} · ×{item.quantity}
                  </p>
                </div>
                <span className="shrink-0 text-sm tabular-nums text-ink">
                  {formatPrice((Number(item.variant.product.price) * item.quantity).toFixed(2), locale)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-baseline justify-between gap-4">
            <span className="text-sm text-ink-soft">{dict.cart.total}</span>
            <span className="text-xl font-semibold tabular-nums text-ink">
              {formatPrice(cart?.subtotal ?? "0", locale)}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}

function SuccessView({ order }: { order: OrderDetail | null }) {
  const { dict, locale } = useI18n();
  const number = order?.number ? interpolate(dict.checkout.success.number, { number: order.number }) : null;
  const ordersHref = localePath(locale, order?.id ? `/account/orders/${order.id}` : "/account/orders");

  return (
    <div className="mx-auto max-w-2xl border border-line bg-canvas">
      <StatePanel
        framed={false}
        eyebrow={dict.checkout.success.eyebrow}
        title={dict.checkout.success.title}
        body={number ? `${number} — ${dict.checkout.success.body}` : dict.checkout.success.body}
        action={
          <>
            <LinkButton href={ordersHref}>
              {dict.checkout.success.orders}
              <ArrowEnd className="size-4" />
            </LinkButton>
            <LinkButton href={localePath(locale, "/products")} variant="outline">
              {dict.checkout.success.shop}
            </LinkButton>
          </>
        }
      />
    </div>
  );
}

function CheckoutSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <div className="space-y-12 lg:col-span-7">
        <div>
          <Skeleton className="h-3 w-28" />
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-3 h-10 w-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-line pt-10">
          <Skeleton className="h-3 w-32" />
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-3 h-10 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="lg:col-span-5">
        <div className="skeleton h-96 w-full" />
      </div>
    </div>
  );
}
