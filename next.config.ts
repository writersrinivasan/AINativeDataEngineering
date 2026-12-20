import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // alasql pulls optional Node modules; keep it out of the server bundle.
  serverExternalPackages: ["alasql"],
  outputFileTracingIncludes: { "/trainer/[slug]": ["./content/trainer-kit/**/*"], "/api/assistant": ["./content/trainer-kit/**/*"] },
};

export default nextConfig;
