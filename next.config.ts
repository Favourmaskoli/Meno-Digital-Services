import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Image uploads (up to 5 MB) are sent through server actions.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
