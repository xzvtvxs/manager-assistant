import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // По этим файлам на Vercel создаётся временная база, см. shared/server/temporary-db.ts.
  outputFileTracingIncludes: { "/api/**/*": ["./prisma/migrations/**/*.sql"] },
};

export default nextConfig;
