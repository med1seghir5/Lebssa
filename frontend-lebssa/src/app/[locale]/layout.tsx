import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import { Alexandria, Mona_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/shared/app-providers";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n";
import { defaultLocale, isLocale, localeMeta, type Locale } from "@/i18n/config";
import "../globals.css";

const monaSans = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona",
  display: "swap",
});

const alexandria = Alexandria({
  subsets: ["arabic", "latin"],
  variable: "--font-alexandria",
  display: "swap",
});

export function generateStaticParams() {
  return [{ locale: defaultLocale }];
}

/** Métadonnées du layout, mises en cache (lecture d'env + dictionnaire, sans données de requête). */
async function buildMetadata(locale: Locale): Promise<Metadata> {
  "use cache";
  cacheLife("days");

  const dict = getDictionary(locale);
  return {
    metadataBase: siteConfig.siteUrl,
    title: {
      default: dict.meta.title,
      template: `%s — ${dict.brand.name}`,
    },
    description: dict.meta.description,
    applicationName: dict.brand.name,
    icons: { icon: "https://res.cloudinary.com/daqvmqmji/image/upload/lebssa/ui/icon.svg" },
    formatDetection: { telephone: false },
    openGraph: {
      type: "website",
      siteName: dict.brand.name,
      title: dict.meta.title,
      description: dict.meta.description,
      locale: "fr_FR",
    },
  };
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = isLocale(locale) ? locale : "fr";
  return buildMetadata(safeLocale);
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  const dict = getDictionary(locale);
  const meta = localeMeta[locale];

  return (
    <html
      lang={meta.htmlLang}
      dir={meta.dir}
      className={`${monaSans.variable} ${alexandria.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Applique le thème mémorisé (ou la préférence système) avant le premier rendu. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var t=localStorage.getItem("lebassti-theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)){document.documentElement.classList.add("dark")}}catch(e){}})();',
          }}
        />
      </head>
      <body>
        <AppProviders locale={locale} dict={dict}>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
