// SPDX-License-Identifier: AGPL-3.0-only
import { CalendarDays, Music2, User } from "lucide-react";

import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

import { BrowserFrame } from "./Frame";

const events: Record<number, { name: string; tone: "planning" | "music" | "account" }[]> = {
  3: [{ name: "Leaders", tone: "account" }],
  7: [{ name: "Service 10:30", tone: "planning" }],
  10: [{ name: "Rehearsal", tone: "music" }],
  14: [
    { name: "Service 10:30", tone: "planning" },
    { name: "Youth", tone: "account" },
  ],
  17: [{ name: "Rehearsal", tone: "music" }],
  21: [{ name: "Service 10:30", tone: "planning" }],
  24: [{ name: "Carols", tone: "music" }],
  28: [{ name: "Service 10:30", tone: "planning" }],
};
const toneCls = {
  planning: "bg-[var(--app-planning-tint)] text-[var(--app-planning)]",
  music: "bg-[var(--app-music-tint)] text-[var(--app-music)]",
  account: "bg-[var(--app-account-tint)] text-[var(--app-account)]",
};

export function CalendarPreview({ label }: { label?: string | undefined }) {
  const t = useT();
  const days = Array.from({ length: 35 }, (_, i) => i);
  return (
    <BrowserFrame title="planning.hosanna.live" label={label}>
      <div className="p-3 text-[11px]">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold text-foreground">
            <CalendarDays className="h-3.5 w-3.5 text-[var(--app-planning)]" />
            {t.previews.calendar}
          </span>
          <span className="rounded border border-border px-2 py-0.5 text-muted-foreground">
            {t.previews.today}
          </span>
        </div>
        <div className="grid grid-cols-7 overflow-hidden rounded-md border border-border">
          {days.map((d) => {
            const day = d - 1;
            return (
              <div
                key={d}
                className={cn(
                  "min-h-[52px] border-border p-1",
                  d % 7 !== 6 && "border-r",
                  d < 28 && "border-b",
                  day < 1 || day > 31 ? "bg-secondary/60" : "",
                )}
              >
                {day >= 1 && day <= 31 ? (
                  <span
                    className={cn(
                      "text-[10px]",
                      day === 14
                        ? "rounded-full bg-[var(--app-planning)] px-1.5 text-primary-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {day}
                  </span>
                ) : null}
                {(events[day] ?? []).map((e) => (
                  <span
                    key={e.name}
                    className={cn(
                      "mt-0.5 block truncate rounded px-1 text-[9px] font-medium",
                      toneCls[e.tone],
                    )}
                  >
                    {e.name}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </BrowserFrame>
  );
}

export function ServicePlanPreview({
  label,
  compact = false,
}: {
  label?: string | undefined;
  compact?: boolean;
}) {
  const t = useT();
  const items = [
    { time: "10:30", name: t.previews.welcome, who: "Ana", song: false },
    { time: "10:35", name: "Holy, Holy, Holy", who: "D · 96", song: true },
    { time: "10:40", name: "Be Thou My Vision", who: "D · 84", song: true },
    { time: "10:50", name: t.previews.sermon, who: "Pedro", song: false },
    { time: "11:25", name: "Amazing Grace", who: "G · 72", song: true },
    { time: "11:30", name: t.previews.sendOff, who: "Pedro", song: false },
  ];
  return (
    <BrowserFrame title="planning.hosanna.live · Service" label={label}>
      <div
        className={cn(
          "grid min-h-[300px] text-[12px]",
          !compact && "md:grid-cols-[minmax(0,1fr)_170px]",
        )}
      >
        <div className="p-4">
          <p className="text-[15px] font-semibold text-foreground">{t.previews.service}</p>
          <p className="text-[11px] text-muted-foreground">{t.previews.sunday} · 10:30</p>
          <p className="mt-4 mb-2 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            {t.previews.order}
          </p>
          <ol className="grid gap-1">
            {items.map((i) => (
              <li
                key={i.time}
                className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border px-2 py-1.5"
              >
                <span className="font-chord text-[10px] text-muted-foreground">{i.time}</span>
                <span className="flex min-w-0 items-center gap-1.5 truncate font-medium text-foreground">
                  {i.song ? (
                    <Music2 className="h-3.5 w-3.5 shrink-0 text-[var(--app-music)]" />
                  ) : null}
                  {i.name}
                </span>
                <span
                  className={cn(
                    "text-[10px]",
                    i.song ? "font-chord text-[var(--app-music)]" : "text-muted-foreground",
                  )}
                >
                  {i.who}
                </span>
              </li>
            ))}
          </ol>
        </div>
        {compact ? null : (
          <aside className="border-t border-border bg-secondary/60 p-4 md:border-t-0 md:border-l">
            <p className="mb-2 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              {t.previews.team}
            </p>
            {["Ana", "Pedro", "Inês", "Rui"].map((n, idx) => (
              <p key={n} className="flex items-center gap-2 py-1 text-foreground">
                <User className="h-3.5 w-3.5 text-[var(--app-planning)]" />
                {n}
                <span
                  className={cn(
                    "ml-auto h-1.5 w-1.5 rounded-full",
                    idx === 3 ? "bg-border" : "bg-[var(--app-planning)]",
                  )}
                />
              </p>
            ))}
          </aside>
        )}
      </div>
    </BrowserFrame>
  );
}
