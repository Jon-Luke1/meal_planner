import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Keep recently visited tabs in the browser for a short while so switching back is instant.
    // Saving anything (a server action) clears this cache, so your own changes show right away.
    staleTimes: { dynamic: 30, static: 30 },
  },
  /* config options here */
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
