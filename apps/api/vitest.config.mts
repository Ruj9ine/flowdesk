import { defineConfig } from "vitest/config";

const DEFAULT_DB = "postgresql://flowdesk:flowdesk_dev_password@localhost:5432/flowdesk_test";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Never treat compiled output as tests.
    exclude: ["dist/**", "node_modules/**"],
    globalSetup: ["./src/test/global-setup.ts"],
    fileParallelism: false, // integration tests share one database
    testTimeout: 20_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? DEFAULT_DB,
      JWT_SECRET: "test-secret-test-secret-test-secret-1234",
      CLIENT_URL: "http://localhost:5173",
      BCRYPT_ROUNDS: "4",
      RATE_LIMIT_ENABLED: "false",
      LOG_LEVEL: "silent",
    },
  },
});
