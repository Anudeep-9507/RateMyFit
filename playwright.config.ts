import { defineConfig, devices } from "@playwright/test";

// Runs the production build against its own throwaway backend.
// Build first: npm run build:local
const env = {
  SUPABASE_URL: "http://127.0.0.1:54322",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local",
  SUPABASE_SECRET_KEY: "sb_secret_local",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3217",
  RATE_LIMIT_SALT: "test",
};
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  reporter: "list",
  use: { baseURL: "http://localhost:3217", channel: "chrome", trace: "off" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } }, grep: /@desktop/ },
  ],
  webServer: [
    { command: "node scripts/backend.mjs --reset", port: 54322, timeout: 60_000, env: { BACKEND_PORT: "54322", BACKEND_DIR: "test-results/backend" } },
    { command: "node node_modules/next/dist/bin/next start -p 3217", port: 3217, timeout: 60_000, env },
  ],
});
