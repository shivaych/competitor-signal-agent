import type { NextConfig } from "next";

const config: NextConfig = {
  // Set NEXT_BASE_PATH (e.g. "/competitor") when serving behind a path-based
  // reverse proxy. Left undefined on Vercel so the app serves at the root.
  basePath: process.env.NEXT_BASE_PATH || undefined,
  // The production server is a small (2 GB RAM) box; cap build parallelism so
  // `next build` doesn't spawn multiple workers and exhaust memory.
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
    cpus: 1,
    workerThreads: false,
  },
};

export default config;
