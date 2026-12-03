// SPDX-License-Identifier: AGPL-3.0-only
import { useState } from "react";
import { AlertTriangle, Check, Copy, Info, Lightbulb } from "lucide-react";

import { useI18n, type Language } from "@/lib/i18n";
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
  const { language, t } = useI18n();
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
    <figure className="overflow-hidden rounded-2xl border border-white/15 bg-slate-950/90 shadow-2xl ring-1 ring-inset ring-white/5">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 bg-gradient-to-b from-slate-900 to-slate-900/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex shrink-0 gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
          </span>
          <figcaption className="truncate font-mono text-xs text-cyan-200/80">{label}</figcaption>
          <span className="hidden shrink-0 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/40 sm:inline-flex">
            ChordPro
          </span>
        </div>
        <button
          type="button"
          onClick={copy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-medium text-white/70 transition-colors hover:border-cyan-400/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
        >
          {copied ? (
            <Check className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
          {copied ? t("docs.copied") : t("docs.copy")}
        </button>
      </div>
      <div className="selection:bg-cyan-500/30">
        <ChordProCode code={code} />
      </div>
      {note && (
        <figcaption className="border-t border-white/10 px-5 py-3 text-xs text-white/60">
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
  const { language } = useI18n();
  return (
    <figure className="rounded-2xl border border-white/15 bg-slate-900/60 p-5 backdrop-blur-md">
      <figcaption className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-cyan-200/70">
        {label}
      </figcaption>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        {lines.map((line, index) => (
          <div key={index}>
            <div className="h-4 font-mono text-sm font-bold text-cyan-300">{line.chord ?? ""}</div>
            <div className="font-display text-lg leading-snug text-white/90">{line.text}</div>
          </div>
        ))}
      </div>
      {note && (
        <figcaption className="mt-4 border-t border-white/10 pt-3 text-xs text-white/60">
          {localize(note, language)}
        </figcaption>
      )}
    </figure>
  );
}

const CALLOUT_STYLES = {
  tip: {
    icon: Lightbulb,
    container: "border-cyan-500/30 bg-cyan-950/40",
    iconColor: "text-cyan-300",
    title: "text-cyan-200",
  },
  warning: {
    icon: AlertTriangle,
    container: "border-amber-500/30 bg-amber-950/40",
    iconColor: "text-amber-300",
    title: "text-amber-200",
  },
  note: {
    icon: Info,
    container: "border-white/20 bg-white/5",
    iconColor: "text-white/70",
    title: "text-white",
  },
} as const;

function DirectiveReference({ groups }: { groups: DocDirectiveGroup[] }) {
  const { language, t } = useI18n();

  const renderAliases = (entry: DocDirectiveEntry) => {
    if (!entry.aliases?.length) return null;
    return (
      <div className="mt-1 text-[11px] text-white/50">
        {t("docs.aliases")}:{" "}
        <span className="font-mono text-cyan-200/80">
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
              className="font-display text-xl font-semibold text-white"
            >
              {localize(group.title, language)}
            </h3>
            <span className="text-xs text-white/50">
              {t("docs.directiveCount", { count: group.entries.length })}
            </span>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-white/15 bg-slate-900/60 shadow-xl backdrop-blur-md">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-widest text-white/50">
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
                    className="border-b border-white/5 align-top last:border-0 odd:bg-white/[0.03]"
                  >
                    <th scope="row" className="px-4 py-4 font-normal">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-mono text-sm font-bold text-cyan-300">{`{${entry.name}}`}</code>
                        {entry.hosanna && (
                          <span className="rounded-full bg-cyan-400 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-950">
                            {t("common.exclusiveHosanna")}
                          </span>
                        )}
                      </div>
                      {renderAliases(entry)}
                    </th>
                    <td className="px-4 py-4 font-mono text-xs text-white/70">{entry.syntax}</td>
                    <td className="px-4 py-4">
                      <code className="block break-words font-mono text-xs text-white/85">
                        {entry.values}
                      </code>
                    </td>
                    <td className="px-4 py-4">
                      <code className="block break-all font-mono text-xs text-cyan-100/80">
                        {entry.example}
                      </code>
                    </td>
                    <td className="px-4 py-4 text-[13px] leading-relaxed text-white/75">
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

function cellText(cell: DocTableCell, language: Language): string {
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
  const { language } = useI18n();
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/15 bg-slate-900/60 shadow-xl backdrop-blur-md">
      <table className="w-full min-w-[40rem] text-left text-sm">
        {caption && (
          <caption className="px-4 pt-4 text-left text-xs text-white/60">
            {localize(caption, language)}
          </caption>
        )}
        <thead>
          <tr className="border-b border-white/10 text-[11px] uppercase tracking-widest text-white/50">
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
              className="border-b border-white/5 align-top last:border-0 odd:bg-white/[0.03]"
            >
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={cn(
                    "px-4 py-3.5 text-[13px] leading-relaxed",
                    monoColumns.includes(cellIndex)
                      ? "whitespace-nowrap font-mono text-xs text-cyan-200"
                      : "text-white/75",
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
  const { language } = useI18n();

  switch (block.kind) {
    case "paragraph":
      return (
        <p className="text-base leading-relaxed text-white/80">{localize(block.text, language)}</p>
      );

    case "subheading":
      return (
        <h3 id={block.id} className="scroll-mt-32 font-display text-lg font-semibold text-white">
          {localize(block.text, language)}
        </h3>
      );

    case "list":
      return block.ordered ? (
        <ol className="list-decimal space-y-2.5 pl-5 text-base leading-relaxed text-white/80 marker:text-cyan-300">
          {block.items.map((item, index) => (
            <li key={index}>{localize(item, language)}</li>
          ))}
        </ol>
      ) : (
        <ul className="space-y-2.5 text-base leading-relaxed text-white/80">
          {block.items.map((item, index) => (
            <li key={index} className="flex gap-3">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400"
              />
              <span>{localize(item, language)}</span>
            </li>
          ))}
        </ul>
      );

    case "code":
      return <CodeBlock label={block.label} code={block.code} note={block.note} />;

    case "lyric":
      return <LyricBlock label={block.label} lines={block.lines} note={block.note} />;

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
            <p className="text-sm leading-relaxed text-white/80">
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
          monoColumns={block.monoColumns}
          caption={block.caption}
        />
      );

    case "cards":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {block.items.map((item, index) => (
            <div
              key={index}
              className="rounded-2xl border border-white/15 bg-slate-900/60 p-5 backdrop-blur-md"
            >
              <h3 className="font-display text-base font-semibold text-white">
                {localize(item.title, language)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                {localize(item.text, language)}
              </p>
              {item.code && (
                <code className="mt-3 block break-all font-mono text-xs text-cyan-200/80">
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
