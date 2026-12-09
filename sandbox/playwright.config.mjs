import { defineConfig } from "@playwright/test";

const runningSandbox = process.env.CROP_TEST_URL;
const url = runningSandbox || "http://127.0.0.1:44010";

export default defineConfig({
  testDir: "./browser-tests",
  testMatch: "image-crop.spec.mjs",
  use: {
    baseURL: url,
    viewport: { width: 390, height: 844 },
    screenshot: "off",
    video: "off",
    trace: "off",
  },
  projects: ["chromium", "firefox", "webkit"].map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
  webServer: runningSandbox
    ? undefined
    : {
        command: "bun run build && bun run serve --port 44010",
        url: `${url}/image-crop`,
      },
});
