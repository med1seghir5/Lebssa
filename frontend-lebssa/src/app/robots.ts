import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { defaultLocale } from "@/i18n/config";

const locale = defaultLocale;

/** Robots publics : storefront indexable, espaces privés et pages d'auth exclus. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        `/${locale}/admin`,
        `/${locale}/account`,
        `/${locale}/cart`,
        `/${locale}/login`,
        `/${locale}/register`,
        `/${locale}/forgot-password`,
        `/${locale}/reset-password`,
        `/${locale}/atelier`,
      ],
    },
    sitemap: `${siteConfig.siteUrl}/sitemap.xml`,
  };
}
