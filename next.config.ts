import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    // Disable TypeScript errors during build
    ignoreBuildErrors: true,
  },
  eslint: {
    // Optionally disable ESLint during build as well
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
