import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The stylesheet is tiny, so send it with the page instead of as a blocking request.
  experimental: { inlineCss: true },
};

export default nextConfig;
