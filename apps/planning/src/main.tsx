import { applySuiteAppAccent } from "@hosanna/auth";
import "@hosanna/ui/css";
import { configureApiClient, getDatabase } from "@hosanna/workspace-data";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { getAuthOrigin } from "./lib/authOrigin";

configureApiClient(localStorage.getItem("server_url") || import.meta.env.VITE_API_URL || "/api", {
  identityBaseURL: getAuthOrigin(),
});
applySuiteAppAccent("planning");
void getDatabase().catch((error: unknown) => {
  console.warn("[planning] initial database open failed:", error);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
