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
  if (SECTION_CLOSE.test(name)) return "font-medium text-rose-700";
  if (SECTION_OPEN.test(name)) return "font-medium text-violet-700";
  if (LAYOUT_DIRECTIVE.test(name)) return "font-medium text-fuchsia-700";
  if (COMMENT_DIRECTIVE.test(name)) return "font-medium text-primary";
  return "font-medium text-primary";
}

function renderValue(value: string, isComment: boolean, key: string): ReactNode {
  const pipe = value.lastIndexOf("|");
  if (pipe === -1) {
    return (
      <span key={key} className={isComment ? "text-muted-foreground italic" : "text-emerald-700"}>
        {value}
      </span>
    );
  }
  return (
    <span key={key}>
      <span className={isComment ? "text-muted-foreground italic" : "text-emerald-700"}>
        {value.slice(0, pipe)}
      </span>
      <span className="text-muted-foreground">|</span>
      <span className="text-amber-700">{value.slice(pipe + 1)}</span>
    </span>
  );
}

function renderDirective(inner: string, key: string): ReactNode {
  const colon = inner.indexOf(":");
  const rawName = (colon === -1 ? inner : inner.slice(0, colon)).trim();
  const value = colon === -1 ? "" : inner.slice(colon + 1);

  return (
    <span key={key}>
      <span className="text-muted-foreground">{"{"}</span>
      <span className={directiveNameClass(rawName)}>{rawName}</span>
      {colon !== -1 && (
        <>
          <span className="text-muted-foreground">:</span>
          {renderValue(value, COMMENT_DIRECTIVE.test(rawName), "value")}
        </>
      )}
      <span className="text-muted-foreground">{"}"}</span>
    </span>
  );
}

function renderChord(chord: string, key: string): ReactNode {
  if (chord.startsWith("*")) {
    return (
      <span key={key}>
        <span className="text-amber-700/60">[</span>
        <span className="italic text-emerald-700">{chord}</span>
        <span className="text-amber-700/60">]</span>
      </span>
    );
  }

  const match = chord.match(/^([A-G](?:#|b)?)([^/]*)(\/[A-G](?:#|b)?)?$/);
  return (
    <span key={key}>
      <span className="text-amber-700/60">[</span>
      {match ? (
        <>
          <span className="font-semibold text-amber-700">{match[1]}</span>
          <span className="font-medium text-amber-700">{match[2]}</span>
          {match[3] && <span className="text-orange-700">{match[3]}</span>}
        </>
      ) : (
        <span className="font-semibold text-amber-700">{chord}</span>
      )}
      <span className="text-amber-700/60">]</span>
    </span>
  );
}

function renderBarline(bar: string, key: string): ReactNode {
  const className =
    bar === "|:" || bar === ":|"
      ? "font-semibold text-fuchsia-700"
      : bar === "||"
        ? "text-violet-700"
        : "text-violet-700";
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
          <span key={index} className="font-semibold text-primary">
            {part}
          </span>
        );
      }
      if (part === "|") {
        return (
          <span key={index} className="text-violet-700">
            {part}
          </span>
        );
      }
      return (
        <span key={index} className="text-muted-foreground">
          {part}
        </span>
      );
    });
}

function renderLine(line: string): ReactNode {
  if (line.trimStart().startsWith("#")) {
    return <span className="italic text-muted-foreground">{line}</span>;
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
        <span key={`t-${index}`} className="text-foreground">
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
          <div key={index} className="group/line flex pl-1 pr-4 transition-colors hover:bg-accent">
            <span
              aria-hidden="true"
              className="w-10 shrink-0 select-none border-r border-border/60 pr-3 text-right text-[11px] leading-[1.75] text-muted-foreground group-hover/line:text-muted-foreground"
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
