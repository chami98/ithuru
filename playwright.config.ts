import { defineConfig, devices } from "@playwright/test";

// Set E2E_PORT when something else, such as your own dev server, holds 3210.
const PORT = process.env.E2E_PORT ?? "3210";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  use: { baseURL: `http://localhost:${PORT}`, contextOptions: { reducedMotion: "reduce" }, trace: "retain-on-failure" },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    // Stands in for Firebase, so tests never create real users.
    { command: "node tests/firebase-stub.mjs", url: "http://127.0.0.1:9099/", reuseExistingServer: false },
    {
      // A production build, so the service worker behaves as it will for real.
      command: `node_modules/.bin/next build && node_modules/.bin/next start -p ${PORT}`,
      env: {
        NEXT_PUBLIC_FIREBASE_EMULATOR_URL: "http://127.0.0.1:9099",
        NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-ithuru",
        NEXT_PUBLIC_FIREBASE_API_KEY: "test-key",
        NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "demo-ithuru.firebaseapp.com",
      },
      timeout: 240_000,
      url: `http://localhost:${PORT}/sign-in`,
      reuseExistingServer: Boolean(process.env.E2E_REUSE_SERVER),
      gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    },
  ],
});
