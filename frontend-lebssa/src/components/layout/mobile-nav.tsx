"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { localePath } from "@/i18n/paths";
import { useI18n } from "@/i18n/provider";
import { ArrowEnd, Check, Close, Mail, Truck } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet } from "@/components/ui/sheet";
import { Wordmark } from "./wordmark";

const list = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05, delayChildren: 0.08 } },
} as const;

const item = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const } },
};

/** Menu mobile plein écran (panneau encre) : navigation, compte, langue, service. */
export function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dict, locale } = useI18n();
  const { user, logout } = useAuth();
  const { categories, status: categoriesStatus } = useCategories();

  const handleLogout = async () => {
    onClose();
    await logout();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={dict.common.menu}
      closeLabel={dict.nav.closeMenu}
      side="start"
      size="lg"
      tone="dark"
      hideHeader
    >
      <div className="flex min-h-full flex-col">
        <div className="flex items-center justify-between px-6 pb-4 pt-5">
          <Wordmark tone="light" />
          <IconButton tone="dark" onClick={onClose} aria-label={dict.nav.closeMenu}>
            <Close />
          </IconButton>
        </div>

        <motion.nav
          aria-label={dict.common.menu}
          variants={list}
          initial="hidden"
          animate="visible"
          className="flex flex-1 flex-col px-6 pb-10 pt-8"
        >
          <motion.div variants={item}>
            <Link
              href={localePath(locale, "/products")}
              onClick={onClose}
              className="group flex items-center justify-between gap-4 border-b border-night-line py-4"
            >
              <span className="display display-lg text-on-night">{dict.nav.shop}</span>
              <ArrowEnd className="size-6 text-on-night-muted transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
            </Link>
          </motion.div>

          {categories.length > 0 ? (
            <motion.ul variants={item} className="border-b border-night-line py-3">
              {categories.map((category, index) => (
                <li key={category.id}>
                  <Link
                    href={localePath(locale, `/categories/${category.slug}`)}
                    onClick={onClose}
                    className="flex items-center gap-4 py-2.5 text-sm text-on-night-muted transition-colors hover:text-on-night"
                  >
                    <span className="label-micro w-6 text-on-night-faint">
                      {String(index + 2).padStart(2, "0")}
                    </span>
                    {category.name}
                  </Link>
                </li>
              ))}
            </motion.ul>
          ) : (
            <motion.p variants={item} className="border-b border-night-line py-4 text-xs text-on-night-muted">
              {categoriesStatus === "loading" ? dict.common.loading : dict.nav.categoriesSoon}
            </motion.p>
          )}

          <motion.div variants={item} className="mt-10">
            <p className="eyebrow text-on-night-faint">{dict.nav.account}</p>
            <div className="mt-4 flex flex-col gap-3">
              {user ? (
                <>
                  <Link href={localePath(locale, "/account/profile")} onClick={onClose} className="text-[15px] text-on-night-muted transition-colors hover:text-on-night">
                    {dict.nav.profile}
                  </Link>
                  <Link href={localePath(locale, "/account/orders")} onClick={onClose} className="text-[15px] text-on-night-muted transition-colors hover:text-on-night">
                    {dict.nav.orders}
                  </Link>
                  <button type="button" onClick={() => void handleLogout()} className="w-fit text-start text-[15px] text-on-night-muted transition-colors hover:text-on-night">
                    {dict.nav.logout}
                  </button>
                </>
              ) : (
                <>
                  <Link href={localePath(locale, "/login")} onClick={onClose} className="text-[15px] text-on-night-muted transition-colors hover:text-on-night">
                    {dict.nav.login}
                  </Link>
                  <Link href={localePath(locale, "/register")} onClick={onClose} className="text-[15px] text-on-night-muted transition-colors hover:text-on-night">
                    {dict.nav.register}
                  </Link>
                </>
              )}
            </div>
          </motion.div>

          <motion.ul variants={item} className="mt-10 grid gap-2.5 text-xs text-on-night-muted">
            <li className="flex items-center gap-2.5">
              <Truck className="size-4 text-on-night-faint" />
              {dict.footer.serviceItems.delivery}
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="size-4 text-on-night-faint" />
              {dict.footer.serviceItems.email}
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="size-4 text-on-night-faint" />
              {dict.footer.serviceItems.tracking}
            </li>
          </motion.ul>
        </motion.nav>
      </div>
    </Sheet>
  );
}
