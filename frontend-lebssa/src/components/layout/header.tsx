"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useCart } from "@/features/cart/components/cart-provider";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { useDismiss } from "@/hooks/use-dismiss";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { ArrowEnd, Bag, ChevronDown, MenuIcon, Search, UserIcon } from "@/components/ui/icons";
import { MobileNav } from "./mobile-nav";
import { SearchOverlay } from "./search-overlay";
import { ThemeToggle } from "./theme-toggle";
import { Wordmark } from "./wordmark";

const EASE = [0.2, 0, 0, 1] as const;

const CHROME_ICON =
  "relative inline-flex size-9 shrink-0 items-center justify-center rounded-xs text-current transition-opacity duration-200 hover:opacity-60 disabled:pointer-events-none disabled:opacity-40";

/**
 * En-tête fixe façon Icebug : navigation mono à gauche, logotype centré,
 * utilitaires à droite. Le fond et la couleur viennent de `.header-chrome` :
 * transparent et blanc sur le hero de l'accueil (tant qu'on n'a pas défilé),
 * blanc/encre partout ailleurs et dès le moindre défilement.
 */
export function Header() {
  const { dict, locale } = useI18n();
  const { user } = useAuth();
  const { itemCount, openCart } = useCart();
  const { categories, status: categoriesStatus } = useCategories();

  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const megaRef = useRef<HTMLDivElement>(null);

  useDismiss(megaRef, () => setMegaOpen(false), megaOpen);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const overlay = !scrolled && !megaOpen;

  const closeMega = () => setMegaOpen(false);
  const accountHref = user ? "/account/profile" : "/login";

  return (
    <header
      data-overlay={overlay ? "true" : "false"}
      className="header-chrome relative z-50 h-[var(--bar-h)] border-b transition-colors duration-200"
    >
      <div
        ref={megaRef}
        className="relative h-full"
        onMouseLeave={closeMega}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setMegaOpen(false);
          }
        }}
      >
        <div className="shell grid h-full grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Début de ligne : navigation desktop / bouton menu mobile */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              aria-label={dict.nav.openMenu}
              onClick={() => setMobileOpen(true)}
              className={cn(CHROME_ICON, "lg:hidden")}
            >
              <MenuIcon />
            </button>

            <nav aria-label={dict.nav.primaryNav} className="hidden items-center gap-6 lg:flex">
              <button
                type="button"
                aria-expanded={megaOpen}
                aria-controls="mega-boutique"
                onClick={() => setMegaOpen((value) => !value)}
                onMouseEnter={() => setMegaOpen(true)}
                className="inline-flex h-full items-center gap-1 font-mono text-xs uppercase leading-none tracking-[0.03em] underline-offset-4 hover:underline"
              >
                {dict.nav.shop}
                <ChevronDown
                  aria-hidden="true"
                  className={cn("size-3 transition-transform duration-200", megaOpen && "rotate-180")}
                />
              </button>
            </nav>
          </div>

          <Wordmark tone="current" />

          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <ThemeToggle />

            <button
              type="button"
              aria-label={dict.nav.search}
              onClick={() => setSearchOpen(true)}
              className={CHROME_ICON}
            >
              <Search />
            </button>

            <Link
              href={localePath(locale, accountHref)}
              aria-label={user ? dict.nav.account : dict.nav.login}
              className={CHROME_ICON}
            >
              <UserIcon />
            </Link>

            <button
              type="button"
              onClick={openCart}
              aria-label={dict.nav.openCart}
              className="relative inline-flex h-9 items-center gap-2 rounded-xs px-1.5 text-current transition-opacity duration-200 hover:opacity-70 sm:px-2"
            >
              <span className="relative inline-flex">
                <Bag />
                {itemCount > 0 ? (
                  <span className="absolute -end-1.5 -top-1 grid min-w-3.5 place-items-center rounded-xs bg-signal px-0.5 font-mono text-[9px] leading-3.5 text-white">
                    {itemCount}
                  </span>
                ) : null}
              </span>
              <span className="hidden font-mono text-xs uppercase leading-none tracking-[0.03em] lg:inline">
                {dict.nav.cart}
                <span className="ms-1.5 tabular-nums opacity-70">{itemCount}</span>
              </span>
            </button>
          </div>
        </div>

        {/* Méga-menu « Boutique » */}
        <AnimatePresence>
          {megaOpen ? (
            <motion.div
              id="mega-boutique"
              key="mega"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="absolute inset-x-0 top-full hidden border-b border-line bg-canvas text-ink shadow-[0_40px_60px_-40px_rgba(0,0,0,0.35)] lg:block"
            >
              <div className="shell py-10">
                  <p className="eyebrow text-ink-muted">{dict.nav.explore}</p>
                  <ul className="mt-5 grid border-t border-line sm:grid-cols-2 sm:gap-x-10 xl:grid-cols-3">
                    <li>
                      <Link
                        href={localePath(locale, "/products")}
                        onClick={closeMega}
                        className="group flex items-center justify-between gap-4 border-b border-line py-4 text-[15px] font-medium text-ink transition-opacity hover:opacity-70"
                      >
                        <span className="flex items-baseline gap-4">
                          <span className="label-micro text-ink-muted">01</span>
                          {dict.nav.allPieces}
                        </span>
                        <ArrowEnd className="size-4 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 rtl:translate-x-1 rtl:group-hover:translate-x-0" />
                      </Link>
                    </li>
                    {categories.map((category, index) => (
                      <li key={category.id}>
                        <Link
                          href={localePath(locale, `/categories/${category.slug}`)}
                          onClick={closeMega}
                          className="group flex items-center justify-between gap-4 border-b border-line py-4 text-[15px] font-medium text-ink transition-opacity hover:opacity-70"
                        >
                          <span className="flex items-baseline gap-4">
                            <span className="label-micro text-ink-muted">
                              {String(index + 2).padStart(2, "0")}
                            </span>
                            {category.name}
                          </span>
                          <ArrowEnd className="size-4 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 rtl:translate-x-1 rtl:group-hover:translate-x-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {categories.length === 0 ? (
                    <p className="mt-4 text-xs text-ink-muted">
                      {categoriesStatus === "loading" ? dict.common.loading : dict.nav.categoriesSoon}
                    </p>
                  ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
