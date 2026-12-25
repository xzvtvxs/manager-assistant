import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  env: { NEXT_PUBLIC_BROWSER_STORAGE: process.env.VERCEL ? "1" : "" },
  // По этим файлам на Vercel собирается база запроса, см. shared/server/snapshot.ts.
  outputFileTracingIncludes: { "/api/browser": ["./prisma/migrations/**/*.sql"] },
};

export default nextConfig;
