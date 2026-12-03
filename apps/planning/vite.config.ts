import preact from "@preact/preset-vite";
import tailwindcss from "@tailwindcss/vite";
import { createRequire } from "node:module";
import path from "node:path";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

function resolvePackageRoot(id: string, from = import.meta.url): string {
  return path.dirname(createRequire(from).resolve(`${id}/package.json`));
}

const requireFromPlanning = createRequire(import.meta.url);
const reactRouterDomRoot = resolvePackageRoot("react-router-dom");
const reactRouterRoot = resolvePackageRoot(
  "react-router",
  path.join(reactRouterDomRoot, "package.json"),
);
const requireFromReactRouter = createRequire(path.join(reactRouterRoot, "package.json"));

export default defineConfig({
  plugins: [
    preact(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      // Precaches versioned build assets only; API and auth responses stay network-only.
      workbox: {
        maximumFileSizeToCacheInBytes: 4194304,
        cleanupOutdatedCaches: true,
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/^\/api(?:\/|$)/],
        globPatterns: ["**/*.{js,css,html,ico,png,jpg,jpeg,svg,xml,txt,webmanifest}"],
      },
      includeAssets: [
        "planning-icon-192.png",
        "planning-icon-512.png",
        "planning-icon-maskable-192.png",
        "planning-icon-maskable-512.png",
        "apple-touch-icon.png",
        "brand/planning-source.jpeg",
      ],
      devOptions: {
        enabled: false,
      },
      manifest: {
        id: "/",
        name: "Hosanna Planning",
        short_name: "Planning",
        description: "Plan services, events, teams, rooms, and resources in Hosanna Planning.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        theme_color: "#167c62",
        background_color: "#f4f6f8",
        lang: "en",
        icons: [
          {
            src: "planning-icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "planning-icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "planning-icon-maskable-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "planning-icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname) },
      { find: /^react$/, replacement: "preact/compat" },
      { find: /^react-dom$/, replacement: "preact/compat" },
      { find: /^react-dom\/client$/, replacement: "preact/compat" },
      { find: /^react-router-dom$/, replacement: requireFromPlanning.resolve("react-router-dom") },
      {
        find: /^react-router$/,
        replacement: requireFromReactRouter.resolve("react-router"),
      },
      {
        find: /^react-router\/dom$/,
        replacement: requireFromReactRouter.resolve("react-router/dom"),
      },
    ],
    dedupe: ["preact", "react", "react-dom", "react-router-dom", "react-router"],
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
  },
  define: {
    APP_VERSION: JSON.stringify(process.env.npm_package_version),
  },
  server: {
    port: 5175,
  },
});
