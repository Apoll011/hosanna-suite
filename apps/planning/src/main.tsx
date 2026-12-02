import { applySuiteAppAccent } from "@hosanna/auth";
import "@hosanna/ui/css";
import { configureApiClient } from "@hosanna/workspace-data/api";
import { configureWorkspaceDatabaseMode, getDatabase } from "@hosanna/workspace-data/db";
import "./index.css";
import { isDemoMode } from "@hosanna/demo";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { getAuthAppUrl } from "@hosanna/auth/client";

configureApiClient(localStorage.getItem("server_url") || import.meta.env.VITE_API_URL || "/api", {
  identityBaseURL: getAuthAppUrl(),
});
configureWorkspaceDatabaseMode({ isDemoMode });
applySuiteAppAccent("planning");
if (!/^\/demo\/?$/.test(window.location.pathname)) {
  void getDatabase().catch((error: unknown) => {
    console.warn("[planning] initial database open failed:", error);
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
