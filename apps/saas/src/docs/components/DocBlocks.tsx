// SPDX-License-Identifier: AGPL-3.0-only
import { useState } from "react";
import { AlertTriangle, Check, Copy, Info, Lightbulb } from "lucide-react";

import type { Locale } from "@/i18n";
import { useDocsI18n } from "../i18n";
import { cn } from "@/lib/utils";
import type {
  DocBlock,
  DocDirectiveEntry,
  DocDirectiveGroup,
  DocTableCell,
  Localized,
} from "../types";
import { localize } from "../localize";
import { ChordProCode } from "./ChordProCode";

function CodeBlock({ label, code, note }: { label: string; code: string; note?: Localized }) {
  const { language, t } = useDocsI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <figure className="overflow-hidden rounded-2xl border border-border bg-muted shadow-2xl ring-1 ring-inset ring-border/60">
      <div className="flex items-center justify-between gap-4 border-b border-border bg-linear-to-b from-muted to-muted px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex shrink-0 gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
          </span>
          <figcaption className="truncate font-mono text-xs text-primary">{label}</figcaption>
          <span className="hidden shrink-0 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:inline-flex">
            ChordPro
          </span>
        </div>
        <button
          type="button"
          onClick={copy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {copied ? (
            <Check className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
          {copied ? t("docs.copied") : t("docs.copy")}
        </button>
      </div>
      <div className="selection:bg-primary/20">
        <ChordProCode code={code} />
      </div>
      {note && (
        <figcaption className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
          {localize(note, language)}
        </figcaption>
      )}
    </figure>
  );
}

function LyricBlock({
  label,
  lines,
  note,
}: {
  label: string;
  lines: { chord?: string; text: string }[];
  note?: Localized;
}) {
  const { language } = useDocsI18n();
  return (
    <figure className="rounded-2xl border border-border bg-card p-5 backdrop-blur-md">
      <figcaption className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-primary-dark">
        {label}
      </figcaption>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        {lines.map((line, index) => (
          <div key={index}>
            <div className="h-4 font-mono text-sm font-bold text-primary">{line.chord ?? ""}</div>
            <div className="font-display text-lg leading-snug text-foreground">{line.text}</div>
          </div>
        ))}
      </div>
      {note && (
        <figcaption className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
          {localize(note, language)}
        </figcaption>
      )}
    </figure>
  );
}

const CALLOUT_STYLES = {
  tip: {
    icon: Lightbulb,
    container: "border-primary/25 bg-primary-tint",
    iconColor: "text-primary",
    title: "text-primary-dark",
  },
  warning: {
    icon: AlertTriangle,
    container: "border-amber-500/30 bg-amber-950/40",
    iconColor: "text-amber-700",
    title: "text-amber-200",
  },
  note: {
    icon: Info,
    container: "border-border bg-muted",
    iconColor: "text-muted-foreground",
    title: "text-foreground",
  },
} as const;

function DirectiveReference({ groups }: { groups: DocDirectiveGroup[] }) {
  const { language, t } = useDocsI18n();

  const renderAliases = (entry: DocDirectiveEntry) => {
    if (!entry.aliases?.length) return null;
    return (
      <div className="mt-1 text-[11px] text-muted-foreground">
        {t("docs.aliases")}:{" "}
        <span className="font-mono text-primary">
          {entry.aliases.map((alias) => `{${alias}}`).join(" · ")}
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-12">
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`directives-${group.id}`}>
          <div className="mb-4 flex flex-wrap items-baseline gap-3">
            <h3
              id={`directives-${group.id}`}
              className="font-display text-xl font-semibold text-foreground"
            >
              {localize(group.title, language)}
            </h3>
            <span className="text-xs text-muted-foreground">
              {t("docs.directiveCount", { count: group.entries.length })}
            </span>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xl backdrop-blur-md">
            <table className="w-full min-w-3xl text-left text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-widest text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {t("docs.directive")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {t("docs.syntax")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {t("docs.validValues")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {t("docs.example")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {t("docs.description")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {group.entries.map((entry) => (
                  <tr
                    key={entry.name}
                    className="border-b border-border/60 align-top last:border-0 odd:bg-muted/50"
                  >
                    <th scope="row" className="px-4 py-4 font-normal">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-mono text-sm font-bold text-primary">{`{${entry.name}}`}</code>
                        {entry.hosanna && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary-foreground">
                            {t("common.exclusiveHosanna")}
                          </span>
                        )}
                      </div>
                      {renderAliases(entry)}
                    </th>
                    <td className="px-4 py-4 font-mono text-xs text-muted-foreground">
                      {entry.syntax}
                    </td>
                    <td className="px-4 py-4">
                      <code className="block wrap-break-word font-mono text-xs text-foreground">
                        {entry.values}
                      </code>
                    </td>
                    <td className="px-4 py-4">
                      <code className="block break-all font-mono text-xs text-primary-dark">
                        {entry.example}
                      </code>
                    </td>
                    <td className="px-4 py-4 text-[13px] leading-relaxed text-muted-foreground">
                      {localize(entry.description, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

function cellText(cell: DocTableCell, language: Locale): string {
  return typeof cell === "string" ? cell : localize(cell, language);
}

function DocTable({
  columns,
  rows,
  monoColumns = [],
  caption,
}: {
  columns: Localized[];
  rows: DocTableCell[][];
  monoColumns?: number[];
  caption?: Localized;
}) {
  const { language } = useDocsI18n();
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xl backdrop-blur-md">
      <table className="w-full min-w-160 text-left text-sm">
        {caption && (
          <caption className="px-4 pt-4 text-left text-xs text-muted-foreground">
            {localize(caption, language)}
          </caption>
        )}
        <thead>
          <tr className="border-b border-border text-[11px] uppercase tracking-widest text-muted-foreground">
            {columns.map((column, index) => (
              <th key={index} scope="col" className="px-4 py-3 font-semibold">
                {localize(column, language)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="border-b border-border/60 align-top last:border-0 odd:bg-muted/50"
            >
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={cn(
                    "px-4 py-3.5 text-[13px] leading-relaxed",
                    monoColumns.includes(cellIndex)
                      ? "whitespace-nowrap font-mono text-xs text-primary-dark"
                      : "text-muted-foreground",
                  )}
                >
                  {cellText(cell, language)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DocBlockView({ block }: { block: DocBlock }) {
  const { language } = useDocsI18n();

  switch (block.kind) {
    case "paragraph":
      return (
        <p className="text-base leading-relaxed text-muted-foreground">
          {localize(block.text, language)}
        </p>
      );

    case "subheading":
      return (
        <h3
          id={block.id}
          className="scroll-mt-32 font-display text-lg font-semibold text-foreground"
        >
          {localize(block.text, language)}
        </h3>
      );

    case "list":
      return block.ordered ? (
        <ol className="list-decimal space-y-2.5 pl-5 text-base leading-relaxed text-muted-foreground marker:text-primary">
          {block.items.map((item, index) => (
            <li key={index}>{localize(item, language)}</li>
          ))}
        </ol>
      ) : (
        <ul className="space-y-2.5 text-base leading-relaxed text-muted-foreground">
          {block.items.map((item, index) => (
            <li key={index} className="flex gap-3">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
              />
              <span>{localize(item, language)}</span>
            </li>
          ))}
        </ul>
      );

    case "code":
      return (
        <CodeBlock
          label={block.label}
          code={block.code}
          {...(block.note ? { note: block.note } : {})}
        />
      );

    case "lyric":
      return (
        <LyricBlock
          label={block.label}
          lines={block.lines}
          {...(block.note ? { note: block.note } : {})}
        />
      );

    case "callout": {
      const style = CALLOUT_STYLES[block.tone];
      const Icon = style.icon;
      return (
        <div className={cn("flex gap-4 rounded-2xl border p-5", style.container)}>
          <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", style.iconColor)} aria-hidden="true" />
          <div>
            <div className={cn("mb-1 font-semibold", style.title)}>
              {localize(block.title, language)}
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {localize(block.text, language)}
            </p>
          </div>
        </div>
      );
    }

    case "table":
      return (
        <DocTable
          columns={block.columns}
          rows={block.rows}
          {...(block.monoColumns ? { monoColumns: block.monoColumns } : {})}
          {...(block.caption ? { caption: block.caption } : {})}
        />
      );

    case "cards":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {block.items.map((item, index) => (
            <div
              key={index}
              className="rounded-2xl border border-border bg-card p-5 backdrop-blur-md"
            >
              <h3 className="font-display text-base font-semibold text-foreground">
                {localize(item.title, language)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {localize(item.text, language)}
              </p>
              {item.code && (
                <code className="mt-3 block break-all font-mono text-xs text-primary">
                  {item.code}
                </code>
              )}
            </div>
          ))}
        </div>
      );

    case "directives":
      return <DirectiveReference groups={block.groups} />;
  }
}
