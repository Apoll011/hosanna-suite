// SPDX-License-Identifier: AGPL-3.0-only
import { useI18n } from "@/lib/i18n";
import { useCallback, useEffect, useRef, useState } from "react";

export function useHeroSetup() {
  const { t } = useI18n();
  const [canvasReady, setCanvasReady] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [splashRevealed, setSplashRevealed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return (
        window.sessionStorage.getItem("hosanna_splash_seen") === "true" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    } catch {
      return false;
    }
  });
  const impulseTriggerRef = useRef<((targetUv?: { x: number; y: number }) => void) | null>(null);

  useEffect(() => {
    let cancelled = false;

    const waitForEagerImages = () => {
      const eagerImages = Array.from(document.images).filter((img) => img.loading !== "lazy");
      return Promise.all(
        eagerImages.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise<void>((resolve) => {
            const done = () => {
              img.removeEventListener("load", done);
              img.removeEventListener("error", done);
              resolve();
            };
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          });
        }),
      );
    };

    Promise.all([document.fonts.ready.catch(() => undefined), waitForEagerImages()]).then(() => {
      if (!cancelled) setAssetsReady(true);
    });

    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) {
        setAssetsReady(true);
        setCanvasReady(true);
      }
    }, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  const contentReady = canvasReady && assetsReady;
  const heroReady = contentReady && splashRevealed;
  const headlineLines = [
    t("landing.newHero.line1"),
    t("landing.newHero.line2"),
    t("landing.newHero.line3"),
  ] as [string, string, string];

  return {
    headlineLines,
    contentReady,
    heroReady,
    onCanvasReady: useCallback(() => setCanvasReady(true), []),
    onSplashReveal: useCallback(() => setSplashRevealed(true), []),
    impulseTriggerRef,
  };
}
