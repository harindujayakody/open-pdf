import type { CapacitorConfig } from "@capacitor/cli";
export default {
  appId: "app.folio.pdf",
  appName: "Folio",
  webDir: "dist",
  plugins: { SystemBars:{insetsHandling:"disable"},SplashScreen: { launchShowDuration: 1800, showSpinner: false } },
} satisfies CapacitorConfig;


