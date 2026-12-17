import { defineConfig, devices } from "@playwright/test";

const API_PORT = 5100;
const WEB_PORT = 5174;
const E2E_DB = process.env.E2E_DATABASE_URL ?? "postgresql://flowdesk:flowdesk_dev_password@localhost:5432/flowdesk_e2e";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  globalSetup: "./e2e/global-setup.ts",
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    {
      name: "chromium",
      // PW_CHROMIUM_PATH lets a sandbox with a pre-installed browser reuse it; normally `npx playwright install chromium` is enough.
      use: { ...devices["Desktop Chrome"], ...(process.env.PW_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } } : {}) },
    },
  ],
  webServer: [
    {
      command: "npx tsx src/server.ts",
      cwd: "apps/api",
      url: `http://localhost:${API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: "development",
        PORT: String(API_PORT),
        DATABASE_URL: E2E_DB,
        JWT_SECRET: "e2e-only-secret-e2e-only-secret-e2e-only-secret",
        CLIENT_URL: `http://localhost:${WEB_PORT}`,
        RATE_LIMIT_ENABLED: "false",
        BCRYPT_ROUNDS: "4",
        LOG_LEVEL: "warn",
      },
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      cwd: "apps/web",
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_API_PROXY: `http://localhost:${API_PORT}` },
    },
  ],
});
