"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { createPortal } from "react-dom";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { useProductList } from "@/features/products/hooks/use-products";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useLockBodyScroll } from "@/hooks/use-lock-body-scroll";
import { formatPrice } from "@/i18n/format";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { MediaImage } from "@/components/shared/media";
import { ArrowEnd, Close, Search } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Recherche plein écran : un champ d'affichage, des raccourcis vers les catégories. */
export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dict, locale } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const hydrated = useHydrated();
  const inputRef = useRef<HTMLInputElement>(null);
  const { categories } = useCategories();

  const trimmed = query.trim();
  const debounced = useDebouncedValue(trimmed, 250);
  const suggestionQuery = useMemo(
    () => ({ search: debounced, pageSize: 6, sort: "name-asc" as const }),
    [debounced],
  );
  const suggestions = useProductList(suggestionQuery, open && debounced.length > 0);
  const showSuggestions = trimmed.length > 0 && debounced === trimmed;

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) {
      return;
    }

    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const goTo = (path: string) => {
    onClose();
    router.push(localePath(locale, path));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    goTo(trimmed ? `/products?search=${encodeURIComponent(trimmed)}` : "/products");
    setQuery("");
  };

  if (!hydrated) {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="search"
          role="dialog"
          aria-modal="true"
          aria-label={dict.nav.search}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="fixed inset-0 z-[80] flex flex-col overflow-y-auto bg-night text-on-night"
        >
          <motion.div
            initial={{ y: -18 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex min-h-full flex-col"
          >
            <div className="shell flex h-[68px] shrink-0 items-center justify-between lg:h-[76px]">
              <span className="eyebrow text-on-night-muted">{dict.nav.search}</span>
              <IconButton tone="dark" onClick={onClose} aria-label={dict.common.close}>
                <Close />
              </IconButton>
            </div>

            <div className="shell flex flex-1 flex-col justify-center pb-24 pt-8">
              <p className="eyebrow text-on-night-faint">{dict.nav.searchTitle}</p>

              <form
                onSubmit={handleSubmit}
                className="mt-6 flex flex-nowrap items-center gap-x-3 border-b border-on-night/25 pb-5 transition-colors focus-within:border-on-night sm:gap-x-4"
              >
                <Search className="size-6 shrink-0 text-on-night-muted sm:size-8" />
                <input
                  ref={inputRef}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={dict.nav.searchPlaceholder}
                  aria-label={dict.nav.search}
                  enterKeyHint="search"
                  autoComplete="off"
                  className="display min-w-0 flex-1 bg-transparent text-2xl text-on-night placeholder:text-on-night-faint focus:outline-none sm:text-4xl"
                />
                <button
                  type="submit"
                  className="group inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-xs bg-on-night px-2.5 font-mono text-[9px] font-medium uppercase tracking-[0.06em] text-night transition-colors duration-300 hover:bg-signal hover:text-white sm:px-3"
                >
                  {dict.nav.searchSubmit}
                  <ArrowEnd className="size-3.5 transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
                </button>
              </form>

              <p className="mt-4 text-xs text-on-night-muted">{dict.nav.searchHint}</p>

              {showSuggestions && suggestions.status === "success" && suggestions.data ? (
                suggestions.data.items.length > 0 ? (
                  <ul className="mt-8 border-t border-night-line" aria-label={dict.nav.searchSuggestions}>
                    {suggestions.data.items.map((product) => {
                      const cover = product.images[0];
                      return (
                        <li key={product.id} className="border-b border-night-line">
                          <button
                            type="button"
                            onClick={() => {
                              setQuery("");
                              goTo(`/products/${product.slug}`);
                            }}
                            className="group flex w-full items-center gap-4 py-3 text-start transition-opacity duration-200 hover:opacity-70"
                          >
                            <span className="relative size-14 shrink-0 overflow-hidden rounded-xs bg-white">
                              <MediaImage src={cover?.url} alt={cover?.alt ?? product.name} sizes="56px" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-on-night">
                                {product.name}
                              </span>
                              {product.category ? (
                                <span className="block text-xs text-on-night-muted">
                                  {product.category.name}
                                </span>
                              ) : null}
                            </span>
                            <span className="shrink-0 font-mono text-xs text-on-night">
                              {formatPrice(product.price, locale)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-6 text-xs text-on-night-muted">{dict.nav.searchNoResults}</p>
                )
              ) : null}

              {categories.length > 0 ? (
                <div className="mt-12">
                  <p className="label-micro text-on-night-faint">{dict.nav.categories}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {categories.map((category) => (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => goTo(`/products?category=${encodeURIComponent(category.slug)}`)}
                        className="inline-flex h-10 items-center rounded-xs border border-night-line px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-on-night-muted transition-colors duration-300 hover:border-on-night hover:text-on-night"
                      >
                        {category.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
