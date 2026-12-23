"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { MediaImage } from "@/components/shared/media";
import { GarmentViewer } from "@/components/three/garment-viewer";
import { Accordion } from "@/components/ui/accordion";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { Bag, Check, ChevronEnd, Mail, Truck } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { Spinner } from "@/components/ui/spinner";
import { StatePanel } from "@/components/ui/state-panel";
import { useCart } from "@/features/cart/components/cart-provider";
import { formatPrice } from "@/i18n/format";
import { LocaleLink } from "@/i18n/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { localizeColor } from "@/lib/color-label";
import { isNotFoundError, isUnavailableError } from "@/lib/api-client";
import { cn, interpolate } from "@/lib/utils";
import type { Product, ProductVariant } from "@/types/catalog";
import { resolveProductModel } from "../3d-mapping";
import { useProduct } from "../hooks/use-products";

/**
 * Fiche produit (PDP) : galerie photo (bascule vers la visionneuse 3D quand un
 * vêtement 3D correspond), sélection couleur/taille selon les variantes réelles,
 * stock, quantité et ajout au panier.
 */
export function ProductDetail({
  slug,
  initialProduct,
}: {
  slug: string;
  initialProduct?: Product;
}) {
  const { dict, locale } = useI18n();
  const resource = useProduct(slug, slug.length > 0, initialProduct);

  if (resource.status === "loading" || resource.status === "idle") {
    return <ProductDetailSkeleton label={dict.product.loading} />;
  }

  if (resource.status === "error" || !resource.data) {
    const unavailable = isNotFoundError(resource.error) || isUnavailableError(resource.error);

    return (
      <section className="bg-canvas">
        <div className="shell py-20 lg:py-28">
          {unavailable ? (
            <StatePanel
              eyebrow={dict.product.backToShop}
              title={dict.product.unavailable.title}
              body={dict.product.unavailable.body}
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
              title={dict.product.error.title}
              body={dict.product.error.body}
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

  return <ProductView product={resource.data} />;
}

function isSellable(variant: ProductVariant): boolean {
  return variant.isActive && variant.stock > 0;
}

function ProductView({ product }: { product: Product }) {
  const { dict, locale } = useI18n();
  const { addItem, isAdding } = useCart();

  const variants = useMemo(() => product.variants, [product.variants]);
  const colors = useMemo(() => Array.from(new Set(variants.map((variant) => variant.color))), [variants]);
  const fallbackColor = useMemo(
    () => (variants.find(isSellable) ?? variants[0])?.color ?? null,
    [variants],
  );
  const model = useMemo(() => resolveProductModel(product), [product]);

  const images = useMemo(
    () => [...product.images].sort((a, b) => a.position - b.position),
    [product.images],
  );
  const [imageIndex, setImageIndex] = useState(0);
  const [mode, setMode] = useState<"photo" | "3d">("photo");
  const [colorChoice, setColorChoice] = useState<string | null>(fallbackColor);
  const [sizeChoice, setSizeChoice] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addError, setAddError] = useState(false);

  const activeColor = colorChoice && colors.includes(colorChoice) ? colorChoice : fallbackColor;
  const sizes = variants.filter((variant) => variant.color === activeColor);
  const activeSize = sizeChoice && sizes.some((variant) => variant.size === sizeChoice) ? sizeChoice : null;
  const variant = activeSize
    ? (sizes.find((item) => item.size === activeSize) ?? null)
    : null;
  const outOfStock = !variant || !isSellable(variant);
  const cover = images[Math.min(imageIndex, Math.max(0, images.length - 1))] ?? null;
  const currentImageIndex = images.length === 0 ? -1 : Math.min(imageIndex, images.length - 1);

  const selectColor = (nextColor: string) => {
    setColorChoice(nextColor);
    const nextSizes = variants.filter((item) => item.color === nextColor);
    // Taille unique pour cette couleur → présélection.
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

  const accordionItems = [
    {
      id: "details",
      title: dict.product.details,
      content: <p>{product.description?.trim() ? product.description : dict.product.descriptionFallback}</p>,
    },
    {
      id: "delivery",
      title: dict.product.delivery,
      content: <p>{dict.product.deliveryBody}</p>,
    },
  ];

  return (
    <section aria-labelledby="product-title" className="bg-canvas">
      <div className="shell pt-8 pb-24 lg:pt-10 lg:pb-32">
        <nav aria-label={dict.product.breadcrumb} className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <LocaleLink href="/products" className="eyebrow text-ink-muted transition-colors hover:text-ink">
            {dict.product.backToShop}
          </LocaleLink>
          {product.category ? (
            <>
              <ChevronEnd aria-hidden="true" className="size-3 text-ink-faint" />
              <LocaleLink
                href={`/categories/${product.category.slug}`}
                className="eyebrow text-ink-muted transition-colors hover:text-ink"
              >
                {product.category.name}
              </LocaleLink>
            </>
          ) : null}
          <ChevronEnd aria-hidden="true" className="size-3 text-ink-faint" />
          <span aria-current="page" className="eyebrow text-ink">
            {product.name}
          </span>
        </nav>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-16">
          {/* Galerie / visionneuse 3D */}
          <div className="lg:col-span-5 lg:max-w-[34rem]">
            {model ? (
              <div
                role="tablist"
                aria-label={dict.product.viewerLabel}
                className="mb-5 inline-flex rounded-xs border border-line-strong bg-canvas p-1"
              >
                <ModeTab selected={mode === "photo"} onClick={() => setMode("photo")}>
                  {dict.product.tabPhoto}
                </ModeTab>
                <ModeTab selected={mode === "3d"} onClick={() => setMode("3d")}>
                  {dict.product.tab3d}
                </ModeTab>
              </div>
            ) : null}

            <div className="relative aspect-[4/5] overflow-hidden bg-paper">
              {mode === "3d" && model ? (
                <div className="absolute inset-0">
                  <GarmentViewer
                    model={model}
                    labels={{
                      viewerLabel: `${dict.product.viewerLabel} — ${product.name}`,
                      dragToRotate: dict.product.dragToRotate,
                      resetView: dict.product.resetView,
                      autoRotate: dict.product.autoRotate,
                      pauseRotate: dict.product.pauseRotate,
                      loading: dict.showcase.loading,
                      fallbackText: dict.product.viewerUnavailable,
                    }}
                  />
                </div>
              ) : (
                <AnimatePresence initial={false} mode="wait">
                  <motion.div
                    key={cover?.id ?? `empty-${product.id}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0"
                  >
                    <MediaImage
                      src={cover?.url}
                      alt={cover?.alt ?? product.name}
                      sizes="(min-width: 1024px) 36vw, 100vw"
                      priority
                    />
                  </motion.div>
                </AnimatePresence>
              )}
            </div>

            {mode === "photo" && images.length > 1 ? (
              <div className="mt-4 flex flex-wrap gap-3">
                {images.map((image, index) => (
                  <button
                    key={image.id}
                    type="button"
                    onClick={() => setImageIndex(index)}
                    aria-label={interpolate(dict.product.galleryThumb, { index: index + 1 })}
                    aria-current={index === currentImageIndex ? "true" : undefined}
                    className={cn(
                      "relative aspect-[4/5] w-20 overflow-hidden bg-paper transition-all duration-300",
                      index === currentImageIndex
                        ? "ring-1 ring-ink ring-offset-2 ring-offset-canvas"
                        : "opacity-70 hover:opacity-100",
                    )}
                  >
                    <MediaImage src={image.url} alt={image.alt ?? `${product.name} — ${index + 1}`} sizes="80px" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Informations & achat */}
          <div className="lg:col-span-7">
            <div className="lg:sticky lg:top-[calc(var(--header-h,76px)+2rem)]">
              {product.category ? (
                <LocaleLink
                  href={`/categories/${product.category.slug}`}
                  className="eyebrow text-ink-muted transition-colors hover:text-signal-deep"
                >
                  {product.category.name}
                </LocaleLink>
              ) : null}
              <h1 id="product-title" className="display display-xl mt-4 text-ink">
                {product.name}
              </h1>
              <p className="mt-5 text-lg font-semibold tabular-nums text-ink">
                {formatPrice(product.price, locale)}
              </p>

              <div className="mt-8 space-y-7 border-t border-line pt-7">
                {variants.length > 0 ? (
                  <>
                    <div>
                      <p className="eyebrow text-ink-soft" id="color-label">
                        {dict.product.colorLabel}
                        {activeColor ? <span className="ms-2 text-ink">· {localizeColor(activeColor, locale)}</span> : null}
                      </p>
                      <div role="group" aria-labelledby="color-label" className="mt-3 flex flex-wrap gap-2">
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
                                "inline-flex h-10 items-center gap-2 rounded-xs border px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors duration-300",
                                selected
                                  ? "border-ink bg-ink text-canvas"
                                  : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                                !colorHasStock && !selected && "opacity-50",
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "size-1.5 rounded-full",
                                  colorHasStock ? "bg-signal" : "bg-ink-faint",
                                  selected && "bg-on-night",
                                )}
                              />
                              {localizeColor(color, locale)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="eyebrow text-ink-soft" id="size-label">
                        {dict.product.sizeLabel}
                      </p>
                      <div role="group" aria-labelledby="size-label" className="mt-3 flex flex-wrap gap-2">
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
                                "inline-flex h-11 min-w-14 items-center justify-center rounded-xs border px-4 font-mono text-xs font-medium tracking-[0.06em] transition-colors duration-300",
                                selected
                                  ? "border-ink bg-ink text-canvas"
                                  : "border-line-strong text-ink hover:border-ink",
                                !sellable && "cursor-not-allowed border-line text-ink-faint line-through hover:border-line",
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
                          ? dict.product.outOfStock
                          : variant.stock <= 3
                            ? interpolate(dict.product.lowStock, { count: variant.stock })
                            : dict.product.inStock}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p role="status" className="flex items-center gap-2 text-xs font-semibold text-danger">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                    {dict.product.outOfStock}
                  </p>
                )}

                <div className="flex items-center justify-between gap-4">
                  <p className="eyebrow text-ink-soft">{dict.product.quantity}</p>
                  <QuantityStepper
                    value={quantity}
                    min={1}
                    max={Math.max(1, variant?.stock ?? 1)}
                    disabled={outOfStock || isAdding}
                    onChange={setQuantity}
                    labels={{
                      decrease: dict.cart.decrease,
                      increase: dict.cart.increase,
                      quantity: dict.product.quantity,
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
                    {isAdding ? dict.product.adding : dict.product.addToCart}
                  </Button>
                  {!variant && variants.length > 0 ? (
                    <p className="mt-3 text-center text-xs text-ink-muted">{dict.product.selectVariantFirst}</p>
                  ) : null}
                  {addError ? (
                    <Alert tone="error" className="mt-4">
                      {dict.cart.error.update}
                    </Alert>
                  ) : null}
                </div>

                <ul className="grid gap-2.5 border-t border-line pt-6 text-xs text-ink-soft sm:grid-cols-3">
                  <li className="flex items-center gap-2">
                    <Truck className="size-4 text-ink-muted" />
                    {dict.footer.serviceItems.delivery}
                  </li>
                  <li className="flex items-center gap-2">
                    <Mail className="size-4 text-ink-muted" />
                    {dict.footer.serviceItems.email}
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-4 text-ink-muted" />
                    {dict.footer.serviceItems.tracking}
                  </li>
                </ul>

                <Accordion items={accordionItems} defaultOpenId="details" />
              </div>
            </div>
          </div>
        </div>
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

/** Squelette de fiche produit : même grille que la fiche (galerie 5/12, infos 7/12). */
export function ProductDetailSkeleton({ label }: { label: string }) {
  return (
    <section className="bg-canvas" role="status" aria-label={label}>
      <div className="shell pt-8 pb-24 lg:pt-10 lg:pb-32">
        <div className="flex items-center gap-2">
          <div className="skeleton h-3 w-16" />
          <div className="skeleton h-3 w-20" />
        </div>
        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-16">
          <div className="lg:col-span-5 lg:max-w-[34rem]">
            <div className="aspect-[4/5] bg-paper skeleton" />
            <div className="mt-4 flex gap-3">
              {[0, 1, 2].map((key) => (
                <div key={key} className="skeleton aspect-[4/5] w-20" />
              ))}
            </div>
          </div>
          <div className="space-y-5 lg:col-span-7">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton h-12 w-3/4" />
            <div className="skeleton h-5 w-28" />
            <div className="space-y-3 border-t border-line pt-7">
              <div className="skeleton h-3 w-24" />
              <div className="flex gap-2">
                <div className="skeleton h-10 w-24 rounded-xs" />
                <div className="skeleton h-10 w-24 rounded-xs" />
                <div className="skeleton h-10 w-24 rounded-xs" />
              </div>
              <div className="skeleton h-3 w-24" />
              <div className="flex gap-2">
                {[0, 1, 2, 3].map((key) => (
                  <div key={key} className="skeleton h-11 w-14 rounded-xs" />
                ))}
              </div>
              <div className="skeleton h-14 w-full rounded-xs" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
