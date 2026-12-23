"use client";

import Link from "next/link";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { Reveal } from "@/components/shared/reveal";
import { Check, Mail, Truck } from "@/components/ui/icons";
import { Wordmark } from "./wordmark";

const linkClass =
  "text-[13px] leading-normal text-white/85 underline-offset-4 transition-colors duration-200 hover:text-white hover:underline";

/**
 * Pied de page façon Icebug : fond vert forêt (#3c4c3d), texte mono blanc,
 * colonnes de liens à gauche, faits de service à droite, ligne copyright.
 */
export function Footer() {
  const { dict, locale } = useI18n();
  const footer = dict.footer;

  return (
    <footer className="relative bg-forest font-mono text-xs text-white">
      <div className="shell">
        <div className="grid gap-x-6 gap-y-12 py-16 lg:grid-cols-12 lg:py-20">
          <Reveal className="lg:col-span-4">
            <Wordmark tone="light" />
            <p className="mt-5 max-w-xs text-[13px] leading-normal text-forest-muted">
              {footer.tagline}
            </p>
          </Reveal>

          <Reveal className="grid grid-cols-2 gap-8 lg:col-span-5" delay={0.08}>
            <div>
              <h2 className="text-xs uppercase tracking-[0.03em] text-white/60">{footer.shop}</h2>
              <ul className="mt-4 space-y-2.5">
                <li>
                  <Link href={localePath(locale, "/products")} className={linkClass}>
                    {footer.shopLinks.all}
                  </Link>
                </li>
                <li>
                  <Link href={localePath(locale, "/cart")} className={linkClass}>
                    {footer.shopLinks.cart}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs uppercase tracking-[0.03em] text-white/60">{footer.account}</h2>
              <ul className="mt-4 space-y-2.5">
                <li>
                  <Link href={localePath(locale, "/login")} className={linkClass}>
                    {footer.accountLinks.login}
                  </Link>
                </li>
                <li>
                  <Link href={localePath(locale, "/register")} className={linkClass}>
                    {footer.accountLinks.register}
                  </Link>
                </li>
                <li>
                  <Link href={localePath(locale, "/account/orders")} className={linkClass}>
                    {footer.accountLinks.orders}
                  </Link>
                </li>
              </ul>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-3" delay={0.16}>
            <h2 className="text-xs uppercase tracking-[0.03em] text-white/60">{footer.service}</h2>
            <ul className="mt-4 space-y-2.5 text-[13px] leading-normal text-white/85">
              <li className="flex items-start gap-2.5">
                <Truck className="mt-0.5 size-4 shrink-0 text-white/60" />
                {footer.serviceItems.delivery}
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-white/60" />
                {footer.serviceItems.email}
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-white/60" />
                {footer.serviceItems.tracking}
              </li>
            </ul>
          </Reveal>
        </div>

        <div className="flex flex-col gap-2 border-t border-forest-line py-6 text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs uppercase tracking-[0.03em]">{footer.rights}</p>
          <p className="eyebrow text-white/60">{dict.brand.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
