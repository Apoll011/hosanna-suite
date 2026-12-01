import { applySuiteAppAccent } from "@hosanna/auth";
import "@hosanna/ui/css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApiClient } from "../../studio/src/api";
import { getDatabase } from "../../studio/src/db";
import App from "./App";
import "../../studio/src/index.css";

configureApiClient(localStorage.getItem("server_url") || import.meta.env.VITE_API_URL || "/api");
applySuiteAppAccent("planning");
void getDatabase().catch((error: unknown) => {
  console.warn("[planning] initial database open failed:", error);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
