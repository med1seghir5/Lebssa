"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import type { Locale } from "./config";
import { localePath } from "./paths";
import { useI18n } from "./provider";

type LocaleLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  /** Force une autre langue que celle du contexte (sélecteur de langue, par ex.). */
  locale?: Locale;
};

/** Lien interne préfixé par la langue active (composant client). */
export function LocaleLink({ href, locale: localeOverride, ...rest }: LocaleLinkProps) {
  const { locale } = useI18n();
  return <Link href={localePath(localeOverride ?? locale, href)} {...rest} />;
}
