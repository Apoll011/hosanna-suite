// SPDX-License-Identifier: AGPL-3.0-only
import {
  Link,
  Outlet,
  useLocation,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { useI18n } from "@/lib/i18n";
import { applyRouteMeta, getRouteMeta } from "@/lib/seo";
import { captureException, trackPageview } from "@/lib/analytics";
import { CookieBanner } from "@/components/ui/CookieBanner";
import { DOC_TOPIC_PATHS } from "@/docs/registry";

const PRELOAD_ROUTES = [
  "/",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/docs",
  ...DOC_TOPIC_PATHS,
];

function useRouteMetaUpdater() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!pathname.startsWith("/docs")) {
      applyRouteMeta(getRouteMeta(pathname));
    }
    trackPageview(pathname);
  }, [pathname]);
}

function useRoutePreloader() {
  const router = useRouter();
  const { pathname } = useLocation();

  useEffect(() => {
    const preloadAll = () => {
      for (const to of PRELOAD_ROUTES) {
        if (to !== pathname) {
          router.preloadRoute({ to }).catch(() => {});
        }
      }
    };

    if (typeof window !== "undefined") {
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };

      if (typeof win.requestIdleCallback === "function") {
        const id = win.requestIdleCallback(preloadAll, { timeout: 1500 });
        return () => win.cancelIdleCallback?.(id);
      }
      const timer = setTimeout(preloadAll, 800);
      return () => clearTimeout(timer);
    }
  }, [router, pathname]);
}

export function RootComponent() {
  useRouteMetaUpdater();
  useRoutePreloader();

  return (
    <>
      <Outlet />
      <CookieBanner />
    </>
  );
}

export function NotFoundComponent() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">{t("errors.notFoundTitle")}</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          {t("errors.notFoundHeading")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("errors.notFoundDesc")}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("common.backToHome")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const { t } = useI18n();

  useEffect(() => {
    captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("errors.errorHeading")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("errors.errorDesc")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={reset}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("common.tryAgain")}
          </button>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("common.backToHome")}
          </Link>
        </div>
      </div>
    </div>
  );
}
