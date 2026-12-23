import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Le layout racine vit sous `app/[locale]` : une 404 globale couvre les URL sans route.
    globalNotFound: true,
  },
  images: {
    // Next.js 16 exige une liste explicite dès qu'une qualité personnalisée est utilisée.
    qualities: [70, 85, 95],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
