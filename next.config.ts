import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Read from disk by the server, so the build can't see that they're needed.
  outputFileTracingIncludes: { "/api/candidates": ["./data/anime-index.json", "./public/data/favorites.json"] },
};

export default nextConfig;
