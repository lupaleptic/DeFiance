import type { NextConfig } from "next";

// `npm run build:pages` sets NEXT_PUBLIC_DEFIANCE_EDITION=static: a browser-only
// web preview written to out/ for GitHub Pages (no server needed).
const staticEdition = process.env.NEXT_PUBLIC_DEFIANCE_EDITION === "static";
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

const shared: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const nextConfig: NextConfig = staticEdition
  ? {
      // cacheComponents is not supported with a static export.
      ...shared,
      output: "export",
      distDir: "out",
      basePath: basePath || undefined,
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : { ...shared, cacheComponents: true, partialPrefetching: true };

export default nextConfig;
