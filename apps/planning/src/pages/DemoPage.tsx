import { Spinner } from "@hosanna/ui";
import { DEMO_ORG_SLUG, startDemoSession } from "@hosanna/demo";
import { useEffect, useRef, useState } from "react";

export function DemoPage() {
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void startDemoSession(navigator.language || "pt", window.location.search)
      .then(() => window.location.replace(`/${DEMO_ORG_SLUG}/calendar`))
      .catch((error: unknown) => {
        console.error("[Planning demo] Failed to start:", error);
        setFailed(true);
      });
  }, []);

  if (failed) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-m3-bg">
        <p className="text-title">Couldn&apos;t start the demo. Try again.</p>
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
      <p className="text-muted">Starting demo...</p>
    </div>
  );
}
