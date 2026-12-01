import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // postgres.js opens raw TCP/TLS sockets, so it must not be bundled.
  serverExternalPackages: ["postgres"],
  async redirects() {
    return [
      // The game moved from /game to /arcade — keep old links working.
      { source: "/game", destination: "/arcade", permanent: true },
    ];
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
