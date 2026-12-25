import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": root,
      // Вне сборки Next.js пакет намеренно бросает ошибку.
      "server-only": `${root}node_modules/server-only/empty.js`,
    },
  },
  test: { include: ["{app,features,shared}/**/*.test.ts"] },
});
