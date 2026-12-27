import type { NextConfig } from "next";

// Versi demo: halaman jadi tanpa server, memutar rekaman. Dipakai untuk GitHub Pages.
const demo = process.env.NEXT_PUBLIC_DEMO === "1";

const nextConfig: NextConfig = {
  ...(demo
    ? {
        output: "export",
        basePath: process.env.PAGES_BASE_PATH ?? "",
        // Terpisah, supaya tidak mengganggu versi live yang sedang jalan di folder yang sama.
        distDir: "out",
      }
    : {
        // Belum didukung untuk halaman jadi.
        cacheComponents: true,
        partialPrefetching: true,
        // Alamat data memakai akhiran .live.ts, jadi hanya ada di versi live.
        pageExtensions: ["live.ts", "tsx", "ts"],
      }),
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
