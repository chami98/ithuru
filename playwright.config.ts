import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  use: { baseURL: "http://localhost:3210", trace: "retain-on-failure" },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { // A production build, so the service worker behaves as it will for real.
    command: "node_modules/.bin/next build && node_modules/.bin/next start -p 3210",
    env: { E2E_NO_RATE_LIMIT: "1" },
    timeout: 240_000,
    url: "http://localhost:3210/sign-in",
    reuseExistingServer: Boolean(process.env.E2E_REUSE_SERVER),
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    },
});
