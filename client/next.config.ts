import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    reactCompiler: true,
    // next build writes a self-contained server to .next/standalone, for a small Docker image.
    output: "standalone",
};

export default nextConfig;
