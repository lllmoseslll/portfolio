import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Layout tests build each fixture (CONTENT_FIXTURE, sanity/lib/client.ts) into
  // its own directory, so they never overwrite `.next` or each other.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The OG card reads its two font files with `fs` (components/og/card.tsx),
  // which webpack cannot see, so tracing would leave them out of the deployed
  // bundle and every card would fall back to the default face. Named here for
  // the two image routes that render one.
  outputFileTracingIncludes: {
    "/opengraph-image": ["./components/og/fonts/**"],
    "/twitter-image": ["./components/og/fonts/**"],
    "/blog/[slug]/opengraph-image": ["./components/og/fonts/**"],
    "/blog/[slug]/twitter-image": ["./components/og/fonts/**"],
  },
  images: {
    // AVIF first, WebP second, original format as the last resort. Every
    // <Image> below therefore ships modern formats without any per-call work.
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/**",
      },
    ],
  },
};

export default nextConfig;
