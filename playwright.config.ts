import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3198";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 60000,
  expect: { timeout: 15000 },
  webServer: { command: "npm run start -- --port 3198", url: baseURL },
  use: { baseURL, launchOptions: { executablePath: process.env.CHROMIUM_PATH } }
});
