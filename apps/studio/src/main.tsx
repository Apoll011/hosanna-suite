// SPDX-License-Identifier: AGPL-3.0-only
import { applySuiteAppAccent } from "@hosanna/auth";
import { configureWorkspaceDatabaseMode, getDatabase } from "@hosanna/workspace-data/db";
import "@hosanna/ui/css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./lib/posthog";
import { isDemoMode } from "@hosanna/demo";

configureWorkspaceDatabaseMode({ isDemoMode });
applySuiteAppAccent("music");
if (!/^\/demo\/?$/.test(window.location.pathname)) {
  void getDatabase().catch((err: unknown) => {
    console.warn("[main] initial getDatabase failed:", err);
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
