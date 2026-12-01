import preact from "@preact/preset-vite";
import tailwindcss from "@tailwindcss/vite";
import { createRequire } from "node:module";
import path from "node:path";
import { defineConfig } from "vite";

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
  plugins: [preact(), tailwindcss()],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "../studio") },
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
  server: {
    port: 5175,
  },
});
