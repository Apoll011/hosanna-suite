/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { resolveDemoRedirectPath } from "@/src/lib/demoRedirect";
import { Spinner } from "@hosanna/ui";
import { DEMO_ORG_SLUG, isDemoMode, isDemoSeeded, startDemoSession } from "@hosanna/demo";
import React, { useEffect, useRef, useState } from "react";

export const DemoPage: React.FC = () => {
  const [failure, setFailure] = useState<string | null>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;

    const params = new URLSearchParams(window.location.search);
    const keepExisting = params.get("keep") === "1" && isDemoMode() && isDemoSeeded();
    const target =
      resolveDemoRedirectPath(params.get("redirect"), window.location.origin) ??
      `/${DEMO_ORG_SLUG}/folders`;
    if (keepExisting) {
      window.location.replace(target);
      return;
    }

    const locale = (typeof navigator !== "undefined" && navigator.language) || "pt";
    void startDemoSession(locale, window.location.search, { app: "studio" })
      .then(() => window.location.replace(target))
      .catch((error: unknown) => {
        console.error("[Studio demo] Failed to start:", error);
        setFailure(error instanceof Error ? error.message : String(error));
      });
  }, []);

  if (failure) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center gap-4 bg-m3-bg p-6 text-center text-m3-on-bg">
        <p className="text-lg font-medium">Couldn&apos;t start the demo.</p>
        <p className="max-w-xl text-sm text-m3-on-bg/70" role="alert">
          {failure}
        </p>
        <p className="max-w-xl text-xs text-m3-on-bg/60">
          The demo workspace is created from scratch each time. If the problem persists, clear this
          site&apos;s storage and try again.
        </p>
        <button
          className="px-4 py-2 rounded-md bg-m3-primary text-m3-on-primary text-sm"
          onClick={() => window.location.reload()}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center gap-4 bg-m3-bg">
      <Spinner size="lg" />
      <p className="text-sm text-m3-on-bg/60">Starting demo…</p>
    </div>
  );
};
