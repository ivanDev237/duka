import path from "node:path";
import { defineConfig } from "vitest/config";

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  "mysql://duka:duka@127.0.0.1:3307/duka_test";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Les tests d'intégration partagent une base : pas de parallélisme entre
    // fichiers. Les tests unitaires restent rapides.
    fileParallelism: false,
    hookTimeout: 30_000,
    testTimeout: 30_000,
    env: {
      DATABASE_URL: testDatabaseUrl,
      REDIS_URL: "",
      BUSINESS_TIME_ZONE: "Indian/Comoro",
      NODE_ENV: "test",
    },
  },
});
