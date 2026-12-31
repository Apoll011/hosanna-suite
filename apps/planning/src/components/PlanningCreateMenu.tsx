/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { track } from "@/src/lib/posthog";
import { Button, Can, CanAny, usePresence } from "@hosanna/ui";
import { Calendar, CalendarPlus, Plus } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

interface PlanningCreateMenuProps {
  slugPrefix: string;
  navigate: (path: string) => void;
}

const MENU_ITEM =
  "flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-xs font-medium text-m3-text transition-colors hover:bg-m3-hover focus-visible:bg-m3-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-m3-primary";

const MENU_ICON =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-m3-primary/10 text-m3-primary";

export const PlanningCreateMenu: React.FC<PlanningCreateMenuProps> = ({ slugPrefix, navigate }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const mounted = usePresence(open);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const go = (path: string, item: "service" | "event") => {
    track("create_menu_item_selected", { item });
    setOpen(false);
    navigate(path);
  };

  return (
    <CanAny permissions={["service.create", "agenda.create"]}>
      <div ref={containerRef} className="relative shrink-0">
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setOpen((current) => !current)}
          title={t("addressBar.create")}
          aria-label={t("addressBar.create")}
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
        </Button>

        {mounted ? (
          <div
            role="menu"
            aria-label={t("addressBar.createNew")}
            aria-hidden={!open}
            inert={!open}
            className={`absolute right-0 top-full z-50 mt-3 w-60 rounded-xl border border-m3-border bg-m3-card p-2 shadow-lg [--hosanna-origin:top_right] ${
              open ? "hosanna-surface-enter" : "hosanna-surface-exit"
            }`}
          >
            <div className="px-3 py-2 text-label">{t("addressBar.createNew")}</div>
            <Can permission="service.create">
              <button
                type="button"
                role="menuitem"
                className={MENU_ITEM}
                onClick={() => go(`${slugPrefix}/services?create=1`, "service")}
              >
                <span className={MENU_ICON}>
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                </span>
                {t("addressBar.newService")}
              </button>
            </Can>
            <Can permission="agenda.create">
              <button
                type="button"
                role="menuitem"
                className={MENU_ITEM}
                onClick={() => go(`${slugPrefix}/events?create=1`, "event")}
              >
                <span className={MENU_ICON}>
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                </span>
                {t("agenda.newEvent")}
              </button>
            </Can>
          </div>
        ) : null}
      </div>
    </CanAny>
  );
};
