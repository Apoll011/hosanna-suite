// SPDX-License-Identifier: AGPL-3.0-only
import { Folder, Minus, Music2, Plus, Search, Timer } from "lucide-react";

import { useT } from "@/i18n";

import { BrowserFrame, PhoneFrame } from "./Frame";

const songs = [
  { title: "Amazing Grace", author: "John Newton", key: "G", bpm: 72 },
  { title: "Be Thou My Vision", author: "Traditional Irish", key: "D", bpm: 84 },
  { title: "Holy, Holy, Holy", author: "Reginald Heber", key: "D", bpm: 96 },
  { title: "It Is Well with My Soul", author: "Horatio Spafford", key: "C", bpm: 68 },
  { title: "Come Thou Fount", author: "Robert Robinson", key: "A", bpm: 88 },
];

const verse: { c: string; w: string }[][] = [
  [
    { c: "G", w: "Amazing " },
    { c: "G7", w: "grace, how " },
    { c: "C", w: "sweet the " },
    { c: "G", w: "sound" },
  ],
  [
    { c: "", w: "That saved a " },
    { c: "Em", w: "wretch like " },
    { c: "D", w: "me" },
  ],
  [
    { c: "G", w: "I once was " },
    { c: "G7", w: "lost, but " },
    { c: "C", w: "now am " },
    { c: "G", w: "found" },
  ],
  [
    { c: "", w: "Was " },
    { c: "Em", w: "blind, but " },
    { c: "D", w: "now I " },
    { c: "G", w: "see" },
  ],
];

/** The same chart one whole step up, as a musician sees it after a personal transpose. */
const up: Record<string, string> = { G: "A", G7: "A7", C: "D", Em: "F#m", D: "E" };

function ChordLine({ line }: { line: { c: string; w: string }[] }) {
  return (
    <div className="flex flex-wrap">
      {line.map((s, i) => (
        <span key={i} className="flex flex-col">
          <span className="h-4 font-chord text-[11px] font-semibold text-[var(--app-music)]">
            {s.c}
          </span>
          <span className="font-lyric text-[15px] whitespace-pre text-foreground">{s.w}</span>
        </span>
      ))}
    </div>
  );
}

export function SongLibraryPreview({ label }: { label?: string | undefined }) {
  const t = useT();
  return (
    <BrowserFrame title="studio.hosanna.live" label={label}>
      <div className="grid min-h-[300px] grid-cols-[150px_minmax(0,1fr)] text-[12px]">
        <aside className="border-r border-border bg-secondary/60 p-3">
          <p className="font-semibold text-foreground">{t.previews.library}</p>
          <ul className="mt-3 grid gap-1 text-muted-foreground">
            <li className="flex items-center gap-2 rounded bg-[var(--app-music-tint)] px-2 py-1 font-medium text-[var(--app-music)]">
              <Music2 className="h-3.5 w-3.5" />
              {t.previews.songs}
            </li>
            <li className="flex items-center gap-2 px-2 py-1">
              <Folder className="h-3.5 w-3.5" />
              {t.previews.folders}
            </li>
            <li className="flex items-center gap-2 px-2 py-1">
              <Folder className="h-3.5 w-3.5" />
              {t.previews.collections}
            </li>
          </ul>
        </aside>
        <div className="p-3">
          <div className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-muted-foreground">
            <Search className="h-3.5 w-3.5" />
            {t.previews.search}
          </div>
          <table className="mt-3 w-full">
            <thead className="text-left text-[10px] tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="pb-2 font-medium">{t.previews.songs}</th>
                <th className="pb-2 font-medium">{t.previews.key}</th>
                <th className="hidden pb-2 font-medium sm:table-cell">{t.previews.tempo}</th>
              </tr>
            </thead>
            <tbody>
              {songs.map((s, i) => (
                <tr
                  key={s.title}
                  className={i === 0 ? "bg-[var(--app-music-tint)]" : "border-t border-border"}
                >
                  <td className="py-2 pl-1">
                    <span className="block font-medium text-foreground">{s.title}</span>
                    <span className="text-[10px] text-muted-foreground">{s.author}</span>
                  </td>
                  <td className="font-chord font-semibold text-[var(--app-music)]">{s.key}</td>
                  <td className="hidden text-muted-foreground sm:table-cell">{s.bpm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </BrowserFrame>
  );
}

export function ChordEditorPreview({ label }: { label?: string | undefined }) {
  return (
    <BrowserFrame title="studio.hosanna.live · Amazing Grace" label={label}>
      <div className="grid min-h-[300px] md:grid-cols-2">
        <pre className="overflow-hidden border-b border-border bg-secondary/50 p-4 font-chord text-[11px] leading-6 text-muted-foreground md:border-r md:border-b-0">
          {`{title: Amazing Grace}
{key: G}
{tempo: 72}

{start_of_verse}
[G]Amazing [G7]grace, how [C]sweet the [G]sound
That saved a [Em]wretch like [D]me
[G]I once was [G7]lost, but [C]now am [G]found
Was [Em]blind, but [D]now I [G]see
{end_of_verse}`}
        </pre>
        <div className="p-4">
          <p className="text-[15px] font-semibold text-foreground">Amazing Grace</p>
          <p className="mb-3 text-[11px] text-muted-foreground">John Newton · G · 72 bpm</p>
          <div className="grid gap-1.5">
            {verse.map((l, i) => (
              <ChordLine key={i} line={l} />
            ))}
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

export function PhoneChartPreview({ className }: { className?: string | undefined }) {
  const t = useT();
  return (
    <PhoneFrame className={className}>
      <div className="px-3 pt-2 pb-4">
        <p className="text-[13px] font-semibold text-foreground">Amazing Grace</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-music-tint)] px-2 py-0.5 font-medium text-[var(--app-music)]">
            {t.previews.transpose}
            <Minus className="h-3 w-3" />
            <b className="font-chord">A</b>
            <Plus className="h-3 w-3" />
          </span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">
            {t.previews.capo} 2
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">
            <Timer className="h-3 w-3" />
            72
          </span>
        </div>
        <div className="mt-3 grid gap-1 [&_.font-lyric]:text-[12px]">
          {verse.slice(0, 3).map((l, i) => (
            <ChordLine key={i} line={l.map((s) => ({ ...s, c: up[s.c] ?? s.c }))} />
          ))}
        </div>
      </div>
    </PhoneFrame>
  );
}
