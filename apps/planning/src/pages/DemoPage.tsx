import { Spinner } from "@hosanna/ui";
import { DEMO_ORG_SLUG, isDemoMode, isDemoSeeded, startDemoSession } from "@hosanna/demo";
import { useEffect, useRef, useState } from "react";

export function DemoPage() {
  const [failure, setFailure] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const keepExisting = params.get("keep") === "1" && isDemoMode() && isDemoSeeded();
    if (keepExisting) {
      window.location.replace(`/${DEMO_ORG_SLUG}/calendar`);
      return;
    }

    void startDemoSession(navigator.language || "pt", window.location.search, { app: "planning" })
      .then(() => window.location.replace(`/${DEMO_ORG_SLUG}/calendar`))
      .catch((error: unknown) => {
        console.error("[Planning demo] Failed to start:", error);
        setFailure(error instanceof Error ? error.message : String(error));
      });
  }, []);

  if (failure) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-m3-bg p-6 text-center">
        <p className="text-title">Couldn&apos;t start the demo.</p>
        <p className="max-w-xl text-muted text-sm" role="alert">
          {failure}
        </p>
        <p className="max-w-xl text-muted text-xs">
          The demo workspace is created from scratch each time. If the problem persists, clear this
          site&apos;s storage and try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-10 rounded-md bg-m3-primary px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-m3-bg">
      <Spinner size="lg" />
      <p className="text-muted">Preparing the demo workspace...</p>
    </div>
  );
}
