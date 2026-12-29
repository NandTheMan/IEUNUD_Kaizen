import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";

const frontendDir = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.1.12'],
  turbopack: {
    root: path.resolve(frontendDir, '..'),
  },
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;