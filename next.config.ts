import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The share card reads these fonts from disk at request time.
  outputFileTracingIncludes: {
    "/card": ["./node_modules/@fontsource/*/files/*-latin-*-normal.woff"],
    "/u/[username]/opengraph-image": ["./node_modules/@fontsource/*/files/*-latin-*-normal.woff"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=(), camera=()" },
        ],
      },
      {
        source: "/photo/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, noimageindex" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
