// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect } from "react";

function registerActiveServiceWorker(): void {
  navigator.serviceWorker.register("/sw.js").catch(() => undefined);
}

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  if (document.readyState === "complete") {
    registerActiveServiceWorker();
    return;
  }
  window.addEventListener("load", registerActiveServiceWorker, { once: true });
}

export function useServiceWorkerRegistration(): void {
  useEffect(() => {
    registerServiceWorker();
  }, []);
}
