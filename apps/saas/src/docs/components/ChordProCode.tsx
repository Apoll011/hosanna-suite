// SPDX-License-Identifier: AGPL-3.0-only
import type { ReactNode } from "react";

const TOKEN = /(\{[^{}\n]*\}|\[[^\]\n]*\]|\|\||\|:|:\||\|)/g;
const TAB_LINE = /^[eBGDAE]\|[-0-9|hpb/~^() ]*$/;
const TAB_TOKEN = /(\d+|\||-+)/g;

const SECTION_OPEN = /^(?:start_of_|chorus$|verse$|bridge$)/;
const SECTION_CLOSE = /^end_of_/;
const LAYOUT_DIRECTIVE =
  /^(?:repeat$|new_song$|new_page$|new_physical_page$|column_break$|define$|chord$|pagetype$|textfont$|textsize$|textcolor$|textcolour$|chordfont$|chordsize$|chordcolor$|chordcolour$|tabfont$|tabsize$|gridfont$|gridsize$)/;
const COMMENT_DIRECTIVE = /^(?:comment$|c$|comment_italic$|ci$|comment_box$|cb$)/;

function directiveNameClass(name: string): string {
  if (SECTION_CLOSE.test(name)) return "font-medium text-rose-300";
  if (SECTION_OPEN.test(name)) return "font-medium text-violet-300";
  if (LAYOUT_DIRECTIVE.test(name)) return "font-medium text-fuchsia-300";
  if (COMMENT_DIRECTIVE.test(name)) return "font-medium text-cyan-300";
  return "font-medium text-sky-300";
}

function renderValue(value: string, isComment: boolean, key: string): ReactNode {
  const pipe = value.lastIndexOf("|");
  if (pipe === -1) {
    return (
      <span key={key} className={isComment ? "text-slate-300 italic" : "text-emerald-200/90"}>
        {value}
      </span>
    );
  }
  return (
    <span key={key}>
      <span className={isComment ? "text-slate-300 italic" : "text-emerald-200/90"}>
        {value.slice(0, pipe)}
      </span>
      <span className="text-slate-600">|</span>
      <span className="text-amber-200/90">{value.slice(pipe + 1)}</span>
    </span>
  );
}

function renderDirective(inner: string, key: string): ReactNode {
  const colon = inner.indexOf(":");
  const rawName = (colon === -1 ? inner : inner.slice(0, colon)).trim();
  const value = colon === -1 ? "" : inner.slice(colon + 1);

  return (
    <span key={key}>
      <span className="text-slate-600">{"{"}</span>
      <span className={directiveNameClass(rawName)}>{rawName}</span>
      {colon !== -1 && (
        <>
          <span className="text-slate-600">:</span>
          {renderValue(value, COMMENT_DIRECTIVE.test(rawName), "value")}
        </>
      )}
      <span className="text-slate-600">{"}"}</span>
    </span>
  );
}

function renderChord(chord: string, key: string): ReactNode {
  if (chord.startsWith("*")) {
    return (
      <span key={key}>
        <span className="text-amber-500/50">[</span>
        <span className="italic text-emerald-300">{chord}</span>
        <span className="text-amber-500/50">]</span>
      </span>
    );
  }

  const match = chord.match(/^([A-G](?:#|b)?)([^/]*)(\/[A-G](?:#|b)?)?$/);
  return (
    <span key={key}>
      <span className="text-amber-500/50">[</span>
      {match ? (
        <>
          <span className="font-semibold text-amber-300">{match[1]}</span>
          <span className="font-medium text-amber-200/70">{match[2]}</span>
          {match[3] && <span className="text-orange-300">{match[3]}</span>}
        </>
      ) : (
        <span className="font-semibold text-amber-300">{chord}</span>
      )}
      <span className="text-amber-500/50">]</span>
    </span>
  );
}

function renderBarline(bar: string, key: string): ReactNode {
  const className =
    bar === "|:" || bar === ":|"
      ? "font-semibold text-fuchsia-300"
      : bar === "||"
        ? "text-violet-300"
        : "text-violet-400/80";
  return (
    <span key={key} className={className}>
      {bar}
    </span>
  );
}

function renderTabLine(line: string): ReactNode {
  return line
    .split(TAB_TOKEN)
    .filter(Boolean)
    .map((part, index) => {
      if (/^\d+$/.test(part)) {
        return (
          <span key={index} className="font-semibold text-cyan-300">
            {part}
          </span>
        );
      }
      if (part === "|") {
        return (
          <span key={index} className="text-violet-400/80">
            {part}
          </span>
        );
      }
      return (
        <span key={index} className="text-slate-500">
          {part}
        </span>
      );
    });
}

function renderLine(line: string): ReactNode {
  if (line.trimStart().startsWith("#")) {
    return <span className="italic text-slate-500">{line}</span>;
  }

  if (TAB_LINE.test(line.trimEnd())) {
    return renderTabLine(line);
  }

  return line
    .split(TOKEN)
    .filter(Boolean)
    .map((part, index) => {
      if (part.startsWith("{") && part.endsWith("}")) {
        return renderDirective(part.slice(1, -1), `d-${index}`);
      }
      if (part.startsWith("[") && part.endsWith("]")) {
        return renderChord(part.slice(1, -1), `c-${index}`);
      }
      if (/^[:|]+$/.test(part)) {
        return renderBarline(part, `b-${index}`);
      }
      return (
        <span key={`t-${index}`} className="text-slate-100/90">
          {part}
        </span>
      );
    });
}

export function ChordProCode({ code }: { code: string }) {
  const lines = code.replace(/\n$/, "").split("\n");

  return (
    <div className="overflow-x-auto">
      <div className="min-w-max py-4 font-mono text-[13px] leading-[1.75]">
        {lines.map((line, index) => (
          <div
            key={index}
            className="group/line flex pl-1 pr-4 transition-colors hover:bg-white/[0.035]"
          >
            <span
              aria-hidden="true"
              className="w-10 shrink-0 select-none border-r border-white/5 pr-3 text-right text-[11px] leading-[1.75] text-slate-600 group-hover/line:text-slate-400"
            >
              {index + 1}
            </span>
            <span className="whitespace-pre pl-4">
              {line.length > 0 ? renderLine(line) : "\u00A0"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
