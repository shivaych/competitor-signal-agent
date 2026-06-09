import type { NextConfig } from "next";

const config: NextConfig = {
  // Set NEXT_BASE_PATH (e.g. "/competitor") when serving behind a path-based
  // reverse proxy. Left undefined on Vercel so the app serves at the root.
  basePath: process.env.NEXT_BASE_PATH || undefined,
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default config;
