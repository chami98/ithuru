import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["pg"],
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  devIndicators: false,
};

export default config;
