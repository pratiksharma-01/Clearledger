import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Turbopack CSS loader only used in `next dev --turbopack`.
  // Production builds use webpack + PostCSS (@tailwindcss/postcss via postcss.config.mjs).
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
