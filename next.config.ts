import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  // Vercel's free plan counts every file request, so production loads pictures from a free CDN that mirrors this repository.
  env: { PICTURE_CDN: process.env.VERCEL_ENV === "production" ? "https://cdn.jsdelivr.net/gh/SC136/sidefind@main/public" : "" },
  ...(process.env.SIDEFIND_LOCAL_PREVIEW === "1" ? { devIndicators: false } : {}),
};

export default nextConfig;
