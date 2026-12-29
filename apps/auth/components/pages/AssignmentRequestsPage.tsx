// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AccountCenter } from "@/components/account/AccountCenter";
import { AssignmentRequestsSection } from "@/components/account/AssignmentRequestsSection";
import { useCallback, useEffect, useRef, useState } from "react";

type Toast = { msg: string; type: "success" | "error" };

export function AssignmentRequestsPage() {
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: Toast["type"]) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ msg: message, type });
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  return (
    <AccountCenter toast={toast}>
      <AssignmentRequestsSection onToast={showToast} />
    </AccountCenter>
  );
}
