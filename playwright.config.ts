import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: {
    channel: "chrome",
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  },
  webServer: {
    command: "npx vite preview --host 127.0.0.1",
    url: "http://127.0.0.1:4173",
  },
});
