"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { MediaImage } from "@/components/shared/media";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { Bag, Check, ChevronEnd, Mail, Truck } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { Spinner } from "@/components/ui/spinner";
import { StatePanel } from "@/components/ui/state-panel";
import { useCart } from "@/features/cart/components/cart-provider";
import { useResource } from "@/hooks/use-resource";
import { formatPrice } from "@/i18n/format";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { localizeColor } from "@/lib/color-label";
import { isUnavailableError } from "@/lib/api-client";
import { cn, interpolate } from "@/lib/utils";
import type { Product, ProductVariant } from "@/types/catalog";
import { productsService } from "../services/products.service";
import { ProductDetailSkeleton } from "./product-detail";

/** Clés de couleur des cartes de la section Remises (`?color=`). */
type ColorKey = "noir" | "rouge" | "bleu";
const COLOR_KEYS: readonly ColorKey[] = ["noir", "rouge", "bleu"];

/** Visuels des coloris, servis par Cloudinary (`lebssa/products/coloris/...`). */
const COLOR_IMAGES: Record<ColorKey, string> = {
  noir: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/01-sweat-noir-sans-mannequin.png",
  rouge: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/01-sweat-rouge-sans-mannequin.png",
  bleu: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/products/coloris/01-sweat-bleu-sans-mannequin.png",
};

/** Pastilles de couleur des boutons de teinte. */
const COLOR_SWATCHES: Record<ColorKey, string> = {
  noir: "#1f1f1f",
  rouge: "#b33a3a",
  bleu: "#3f5f8f",
};

/** Libellés possibles de la couleur d'une variante selon la langue saisie en Admin. */
const COLOR_SYNONYMS: Record<ColorKey, string[]> = {
  noir: ["noir", "noire", "black", "أسود", "اسود"],
  rouge: ["rouge", "red", "أحمر", "احمر"],
  bleu: ["bleu", "bleue", "blue", "أزرق", "ازرق"],
};

function colorKeyOf(color: string): ColorKey | null {
  const value = color.trim().toLowerCase();
  return COLOR_KEYS.find((key) => COLOR_SYNONYMS[key].includes(value)) ?? null;
}

function isSellable(variant: ProductVariant): boolean {
  return variant.isActive && variant.stock > 0;
}

/** Cherche le sweat en promotion dans le catalogue (borné à deux requêtes). */
async function loadPromoProduct(signal: AbortSignal): Promise<Product | null> {
  for (const query of [{ search: "sweat", pageSize: 12 }, { pageSize: 24 }] as const) {
    const page = await productsService.list(query, signal);
    const match = page.items.find((product) => product.variants.length > 0);
    if (match) {
      return match;
    }
  }
  return null;
}

/**
 * Fiche du sweat en promotion : coloris (−50 %), tailles et quantités issues
 * des variantes réelles du Catalog, ajout au panier via le panier partagé.
 * Le panier reste facturé au prix catalogue ; le prix barré est un affichage.
 */
export function PromoSweatDetail() {
  const { dict, locale } = useI18n();
  const searchParams = useSearchParams();
  const requestedColor = COLOR_KEYS.find((key) => key === searchParams.get("color")) ?? null;
  const loader = useCallback((signal: AbortSignal) => loadPromoProduct(signal), []);
  const resource = useResource(loader, []);

  if (resource.status === "loading" || resource.status === "idle") {
    return <ProductDetailSkeleton label={dict.product.loading} />;
  }

  if (resource.status === "error" || !resource.data) {
    const unavailable = !resource.data || isUnavailableError(resource.error);

    return (
      <section className="bg-canvas">
        <div className="shell py-20 lg:py-28">
          {unavailable ? (
            <StatePanel
              eyebrow={dict.product.backToShop}
              title={dict.promotions.page.unavailable.title}
              body={dict.promotions.page.unavailable.body}
              framed={false}
              action={
                <LinkButton href={localePath(locale, "/products")} variant="outline">
                  {dict.product.backToShop}
                </LinkButton>
              }
            />
          ) : (
            <StatePanel
              role="alert"
              eyebrow={dict.product.backToShop}
              title={dict.promotions.page.error.title}
              body={dict.promotions.page.error.body}
              framed={false}
              action={
                <button
                  type="button"
                  onClick={resource.reload}
                  className={buttonClassName({ variant: "outline" })}
                >
                  {dict.common.retry}
                </button>
              }
            />
          )}
        </div>
      </section>
    );
  }

  return <PromoProductView product={resource.data} requestedColor={requestedColor} />;
}

function PromoProductView({
  product,
  requestedColor,
}: {
  product: Product;
  requestedColor: ColorKey | null;
}) {
  const { dict, locale } = useI18n();
  const { addItem, isAdding } = useCart();
  const { product: productCopy, promotions } = dict;
  const copy = promotions;

  const variants = useMemo(() => product.variants, [product.variants]);
  const colors = useMemo(() => Array.from(new Set(variants.map((variant) => variant.color))), [variants]);
  const cover = useMemo(
    () => [...product.images].sort((a, b) => a.position - b.position)[0] ?? null,
    [product.images],
  );

  const [colorChoice, setColorChoice] = useState<string | null>(() => {
    if (requestedColor) {
      const match = colors.find((color) => colorKeyOf(color) === requestedColor);
      if (match) {
        return match;
      }
    }
    return (variants.find(isSellable) ?? variants[0])?.color ?? null;
  });
  const [sizeChoice, setSizeChoice] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addError, setAddError] = useState(false);

  const activeColor = colorChoice && colors.includes(colorChoice) ? colorChoice : null;
  const sizes = variants.filter((variant) => variant.color === activeColor);
  const activeSize = sizeChoice && sizes.some((variant) => variant.size === sizeChoice) ? sizeChoice : null;
  const variant = activeSize ? (sizes.find((item) => item.size === activeSize) ?? null) : null;
  const outOfStock = !variant || !isSellable(variant);

  const colorKey = activeColor ? colorKeyOf(activeColor) : null;
  const colorIndex = colorKey ? COLOR_KEYS.indexOf(colorKey) : -1;
  const colorCard = colorIndex >= 0 ? copy.cards[colorIndex] : undefined;
  // Prix promotionnel affiché : −50 % sur le prix catalogue (le panier reste facturé au prix de la base).
  const discountedPrice = (Number(product.price) / 2).toFixed(2);

  const selectColor = (nextColor: string) => {
    setColorChoice(nextColor);
    const nextSizes = variants.filter((item) => item.color === nextColor);
    setSizeChoice(nextSizes.length === 1 ? (nextSizes[0]?.size ?? null) : null);
    setQuantity(1);
    setAddError(false);
  };

  const selectSize = (nextSize: string) => {
    setSizeChoice(nextSize);
    setQuantity(1);
    setAddError(false);
  };

  const handleAdd = async () => {
    if (!variant) {
      return;
    }
    setAddError(false);
    const ok = await addItem({ variantId: variant.id, quantity });
    if (ok) {
      setQuantity(1);
    } else {
      setAddError(true);
    }
  };

  const swatchOf = (color: string): string => {
    const key = colorKeyOf(color);
    return key ? COLOR_SWATCHES[key] : "var(--color-ink-faint)";
  };

  return (
    <section aria-labelledby="promo-product-title" className="bg-canvas">
      <div className="shell pt-5 pb-16 sm:pt-8 lg:pt-10 lg:pb-32">
        <nav aria-label={productCopy.breadcrumb} className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <LocaleLink href="/#promotions" className="eyebrow text-ink-muted transition-colors hover:text-ink">
            {copy.page.back}
          </LocaleLink>
          <ChevronEnd aria-hidden="true" className="size-3 text-ink-faint" />
          <span aria-current="page" className="eyebrow truncate text-ink">
            {product.name}
          </span>
        </nav>

        <div className="mt-5 grid gap-8 sm:mt-8 lg:grid-cols-12 lg:gap-12 xl:gap-16">
          {/* Visuel du coloris + vignettes */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-[calc(var(--header-h,76px)+1.5rem)]">
              <div className="relative aspect-[4/5] max-h-[68svh] overflow-hidden border border-line bg-paper lg:max-h-none">
                <AnimatePresence initial={false} mode="wait">
                  <motion.div
                    key={colorKey ?? cover?.id ?? "empty"}
                    initial={{ opacity: 0, scale: 1.02 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0"
                  >
                    {colorKey ? (
                      <Image
                        src={COLOR_IMAGES[colorKey]}
                        alt={colorCard?.alt ?? product.name}
                        fill
                        sizes="(min-width: 1024px) 40vw, 100vw"
                        className="object-cover"
                        priority
                      />
                    ) : (
                      <MediaImage
                        src={cover?.url}
                        alt={cover?.alt ?? product.name}
                        sizes="(min-width: 1024px) 40vw, 100vw"
                        priority
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
                <span className="display absolute start-3 top-3 bg-signal px-2 py-1 text-sm text-white">
                  {copy.tag}
                </span>
              </div>

              <ul className="mt-3 grid grid-cols-3 gap-2 sm:gap-3" aria-label={productCopy.colorLabel}>
                {COLOR_KEYS.map((key, index) => {
                  const color = colors.find((item) => colorKeyOf(item) === key);
                  if (!color) {
                    return null;
                  }
                  const selected = color === activeColor;
                  const label = copy.cards[index]?.label ?? key;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => selectColor(color)}
                        aria-pressed={selected}
                        aria-label={copy.cards[index]?.alt ?? label}
                        className={cn(
                          "group relative block aspect-square w-full overflow-hidden border bg-paper transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2",
                          selected ? "border-ink" : "border-line opacity-65 hover:opacity-100",
                        )}
                      >
                        <Image
                          src={COLOR_IMAGES[key]}
                          alt=""
                          fill
                          sizes="120px"
                          className="object-cover transition-transform duration-500 ease-[var(--ease-out-quart)] group-hover:scale-105"
                        />
                        <span
                          className={cn(
                            "label-micro absolute inset-x-0 bottom-0 py-1 text-center transition-colors duration-300",
                            selected ? "bg-ink text-on-night" : "bg-canvas/90 text-ink",
                          )}
                        >
                          {label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Choix couleur / taille / panier */}
          <div className="lg:col-span-6 lg:col-start-7">
            <div className="lg:sticky lg:top-[calc(var(--header-h,76px)+1.5rem)]">
              <p className="eyebrow text-signal-deep">{copy.page.eyebrow}</p>
              <h1 id="promo-product-title" className="display display-xl mt-3 text-balance text-ink">
                {product.name}
              </h1>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="display display-md tabular-nums text-signal">
                  {formatPrice(discountedPrice, locale)}
                </p>
                <p className="text-base font-medium tabular-nums text-ink-muted line-through">
                  {formatPrice(product.price, locale)}
                </p>
                <span className="label-micro bg-signal px-2 py-1 text-white">{copy.tag}</span>
              </div>

              <div className="mt-7 space-y-6 border-t border-line pt-6 sm:mt-8 sm:space-y-7 sm:pt-7">
                {variants.length > 0 ? (
                  <>
                    <div>
                      <p className="eyebrow text-ink-soft" id="promo-color-label">
                        {productCopy.colorLabel}
                        {activeColor ? (
                          <span className="ms-2 text-ink">· {localizeColor(activeColor, locale)}</span>
                        ) : null}
                      </p>
                      <div
                        role="group"
                        aria-labelledby="promo-color-label"
                        className="mt-3 flex flex-wrap gap-2"
                      >
                        {colors.map((color) => {
                          const selected = color === activeColor;
                          const colorHasStock = variants.some(
                            (item) => item.color === color && isSellable(item),
                          );
                          return (
                            <button
                              key={color}
                              type="button"
                              onClick={() => selectColor(color)}
                              aria-pressed={selected}
                              className={cn(
                                "inline-flex h-11 items-center gap-2.5 rounded-xs border px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-all duration-300",
                                selected
                                  ? "border-ink bg-ink text-canvas"
                                  : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                                !colorHasStock && !selected && "opacity-50",
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "size-3 rounded-full ring-1 ring-black/15 transition-shadow duration-300",
                                  selected && "ring-2 ring-on-night ring-offset-2 ring-offset-ink",
                                )}
                                style={{ backgroundColor: swatchOf(color) }}
                              />
                              {localizeColor(color, locale)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="eyebrow text-ink-soft" id="promo-size-label">
                        {productCopy.sizeLabel}
                      </p>
                      <div
                        role="group"
                        aria-labelledby="promo-size-label"
                        className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-2"
                      >
                        {sizes.map((item) => {
                          const selected = item.size === activeSize;
                          const sellable = isSellable(item);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => selectSize(item.size)}
                              disabled={!sellable}
                              aria-pressed={selected}
                              className={cn(
                                "inline-flex h-11 items-center justify-center rounded-xs border px-3 font-mono text-xs font-medium tracking-[0.06em] transition-colors duration-300",
                                selected
                                  ? "border-ink bg-ink text-canvas"
                                  : "border-line-strong text-ink hover:border-ink",
                                !sellable &&
                                  "cursor-not-allowed border-line text-ink-faint line-through hover:border-line",
                              )}
                            >
                              {item.size}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {variant ? (
                      <p
                        role="status"
                        className={cn(
                          "flex items-center gap-2 text-xs font-semibold",
                          !isSellable(variant)
                            ? "text-danger"
                            : variant.stock <= 3
                              ? "text-warning"
                              : "text-success",
                        )}
                      >
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                        {!isSellable(variant)
                          ? productCopy.outOfStock
                          : variant.stock <= 3
                            ? interpolate(productCopy.lowStock, { count: variant.stock })
                            : productCopy.inStock}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p role="status" className="flex items-center gap-2 text-xs font-semibold text-danger">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                    {productCopy.outOfStock}
                  </p>
                )}

                <div className="flex items-center justify-between gap-4">
                  <p className="eyebrow text-ink-soft">{productCopy.quantity}</p>
                  <QuantityStepper
                    value={quantity}
                    min={1}
                    max={Math.max(1, variant?.stock ?? 1)}
                    disabled={outOfStock || isAdding}
                    onChange={setQuantity}
                    labels={{
                      decrease: dict.cart.decrease,
                      increase: dict.cart.increase,
                      quantity: productCopy.quantity,
                    }}
                  />
                </div>

                <div>
                  <Button
                    variant="primary"
                    size="lg"
                    className="btn-shine w-full"
                    disabled={outOfStock || isAdding}
                    onClick={() => void handleAdd()}
                  >
                    {isAdding ? <Spinner /> : <Bag className="size-4" />}
                    {isAdding ? productCopy.adding : productCopy.addToCart}
                  </Button>
                  {!variant && variants.length > 0 ? (
                    <p className="mt-3 text-center text-xs text-ink-muted">
                      {productCopy.selectVariantFirst}
                    </p>
                  ) : null}
                  {addError ? (
                    <Alert tone="error" className="mt-4">
                      {dict.cart.error.update}
                    </Alert>
                  ) : null}
                </div>
              </div>

              <ul className="mt-7 grid gap-3 border-t border-line pt-6 text-xs text-ink-soft sm:grid-cols-3 sm:gap-2.5">
                <li className="flex items-center gap-2">
                  <Truck className="size-4 shrink-0 text-ink-muted" />
                  {dict.footer.serviceItems.delivery}
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="size-4 shrink-0 text-ink-muted" />
                  {dict.footer.serviceItems.email}
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 shrink-0 text-ink-muted" />
                  {dict.footer.serviceItems.tracking}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
