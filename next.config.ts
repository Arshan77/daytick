import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "64kb" }, staleTimes: { dynamic: 30, static: 300 } },
};
export default nextConfig;
