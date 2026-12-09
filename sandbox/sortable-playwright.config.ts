import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4410";

export default defineConfig({
  testDir: "./tests",
  testMatch: "sortable-list.browser.spec.ts",
  use: { baseURL, screenshot: "off", video: "off", trace: "off" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command:
      "bun run --cwd .. build && bun run build && bun run serve --port 4410",
    url: `${baseURL}/sortable-list`,
    timeout: 60_000,
  },
});
