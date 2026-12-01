import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // postgres.js opens raw TCP/TLS sockets, so it must not be bundled.
  serverExternalPackages: ["postgres"],
  experimental: {
    // Prompt coding agents about security upgrades during dev/build.
    agentUpgrade: "security",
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
