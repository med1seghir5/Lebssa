import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { siteConfig } from "@/config/site";
import { categoriesService } from "@/features/categories/services/categories.service";
import { productsService } from "@/features/products/services/products.service";
import { defaultLocale } from "@/i18n/config";

interface SitemapCatalog {
  products: { slug: string; createdAt: string }[];
  categories: string[];
}

const SITEMAP_PAGE_SIZE = 100;

/** Articles publiés et catégories visibles (best-effort : API injoignable → sitemap statique). */
async function loadCatalog(): Promise<SitemapCatalog> {
  "use cache";
  cacheLife("hours");

  const firstPage = await productsService
    .list({ page: 1, pageSize: SITEMAP_PAGE_SIZE })
    .catch(() => null);
  const productEntries = [...(firstPage?.items ?? [])];
  for (let page = 2; firstPage && page <= firstPage.totalPages; page += 1) {
    const nextPage = await productsService
      .list({ page, pageSize: SITEMAP_PAGE_SIZE })
      .catch(() => null);
    if (!nextPage) break;
    productEntries.push(...nextPage.items);
  }

  const categories = await categoriesService.list().catch(() => null);

  return {
    products: productEntries.map((product) => ({
      slug: product.slug,
      createdAt: product.createdAt,
    })),
    categories: (categories ?? []).map((category) => category.slug),
  };
}

/** Sitemap public : pages du storefront sous `/fr`, fiches articles et catégories. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.siteUrl;
  const locale = defaultLocale;
  const catalog = await loadCatalog();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/${locale}`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/${locale}/products`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/${locale}/promotions/sweat`, changeFrequency: "weekly", priority: 0.7 },
  ];

  const categoryEntries: MetadataRoute.Sitemap = catalog.categories.map((slug) => ({
    url: `${base}/${locale}/categories/${slug}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const productEntries: MetadataRoute.Sitemap = catalog.products.map((product) => ({
    url: `${base}/${locale}/products/${product.slug}`,
    lastModified: new Date(product.createdAt),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticEntries, ...categoryEntries, ...productEntries];
}
