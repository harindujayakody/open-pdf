import type { CapacitorConfig } from "@capacitor/cli";
export default {
  appId: "app.folio.pdf",
  appName: "OpenPDF",
  includePlugins: [
    "@capacitor/app",
    "@capacitor/share",
    "@capacitor/filesystem",
    "@capacitor/splash-screen",
    "@capacitor/status-bar",
    "@capgo/capacitor-document-scanner",
    "@capacitor-community/admob",
    ...(process.env.OPENPDF_FIREBASE === "1"
      ? ["@capacitor-firebase/crashlytics", "@capacitor-firebase/messaging"]
      : []),
  ],
  webDir: "dist",
  plugins: {
    SystemBars: { insetsHandling: "disable" },
    SplashScreen: { launchShowDuration: 1800, showSpinner: false },
  },
} satisfies CapacitorConfig;
