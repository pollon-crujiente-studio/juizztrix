// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  vite: {
    plugins: [
      // Offline play. The worker is registered only by src/lib/offline.ts,
      // never in dev or in a Lovable preview.
      VitePWA({
        strategies: "generateSW",
        registerType: "autoUpdate",
        injectRegister: null,
        filename: "sw.js",
        outDir: "dist/client",
        manifest: false,
        devOptions: { enabled: false },
        workbox: {
          // The game's code and icons. Music and backgrounds are large, so
          // src/lib/offline.ts copies them afterwards, in the background.
          globPatterns: ["**/*.{js,css,svg,png,webmanifest,woff2}"],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          navigateFallback: null,
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Pages: always the newest when there is a connection.
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
              handler: "NetworkFirst",
              options: { networkTimeoutSeconds: 4 },
            },
            {
              // Music and scenario backgrounds: same-origin files whose name
              // changes whenever their content does.
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin &&
                (url.pathname.startsWith("/__l5e/assets-v1/") ||
                  (url.pathname.startsWith("/assets/") && url.pathname.endsWith(".mp3"))),
              handler: "CacheFirst",
              options: {
                cacheName: "juizztrix-media",
                rangeRequests: true,
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              // Lettering of the game (Google Fonts).
              urlPattern: ({ url }) =>
                url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com",
              handler: "StaleWhileRevalidate",
              options: {
                cacheName: "juizztrix-fonts",
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
  },
});
