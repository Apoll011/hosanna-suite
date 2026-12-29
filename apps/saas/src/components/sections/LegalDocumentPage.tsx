// SPDX-License-Identifier: AGPL-3.0-only
import { useMemo, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";

import dpaEn from "@/content/dpa.en.md?raw";
import dpaEs from "@/content/dpa.es.md?raw";
import dpaPt from "@/content/dpa.pt.md?raw";
import privacyEn from "@/content/pp.en.md?raw";
import privacyEs from "@/content/pp.es.md?raw";
import privacyPt from "@/content/pp.pt.md?raw";
import termsEn from "@/content/tos.en.md?raw";
import termsEs from "@/content/tos.es.md?raw";
import termsPt from "@/content/tos.pt.md?raw";
import {
  LegalContactCard,
  LegalHero,
  padNumber,
  useActiveSection,
} from "@/components/sections/LegalShell";
import { useLang, useT, type Locale } from "@/i18n";
import { cn } from "@/lib/utils";

type LegalPageKind = "privacy" | "terms" | "dpa";

const documents: Record<LegalPageKind, Record<Locale, string>> = {
  privacy: { en: privacyEn, pt: privacyPt, es: privacyEs },
  terms: { en: termsEn, pt: termsPt, es: termsEs },
  dpa: { en: dpaEn, pt: dpaPt, es: dpaEs },
};

const pageCopy: Record<Locale, Record<LegalPageKind, { title: string; subtitle: string }>> = {
  en: {
    privacy: {
      title: "Privacy Policy",
      subtitle: "How we protect your data, your church's privacy, and Google account data.",
    },
    terms: {
      title: "Terms of Service",
      subtitle: "Terms and conditions for using Hosanna applications and services.",
    },
    dpa: {
      title: "Data Processing Agreement",
      subtitle: "How Hosanna processes personal data on behalf of churches under GDPR Article 28.",
    },
  },
  pt: {
    privacy: {
      title: "Política de Privacidade",
      subtitle:
        "Como protegemos os teus dados, a privacidade da tua igreja e os dados da conta Google.",
    },
    terms: {
      title: "Termos de Serviço",
      subtitle: "Os termos e condições de utilização da plataforma e aplicações Hosanna.",
    },
    dpa: {
      title: "Acordo de Tratamento de Dados",
      subtitle:
        "Como a Hosanna trata dados pessoais por conta das igrejas ao abrigo do Artigo 28.º do RGPD.",
    },
  },
  es: {
    privacy: {
      title: "Política de Privacidad",
      subtitle:
        "Cómo protegemos tus datos, la privacidad de tu iglesia y los datos de la cuenta de Google.",
    },
    terms: {
      title: "Términos de Servicio",
      subtitle: "Los términos y condiciones de uso de la plataforma y aplicaciones Hosanna.",
    },
    dpa: {
      title: "Acuerdo de Tratamiento de Datos",
      subtitle:
        "Cómo Hosanna trata datos personales por cuenta de las iglesias conforme al Artículo 28 del RGPD.",
    },
  },
};

type LegalList = { ordered: boolean; items: LegalListItem[] };

type LegalListItem = { text: string; children: LegalList | null };

type LegalBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | ({ kind: "list" } & LegalList)
  | { kind: "table"; headers: string[]; rows: string[][] };

type LegalSection = {
  id: string;
  number: number;
  title: string;
  blocks: LegalBlock[];
};

type ParsedDocument = {
  updated: string;
  version: string;
  intro: LegalBlock[];
  sections: LegalSection[];
};

function stripNumber(title: string): string {
  return title.replace(/^\d+(?:\.\d+)*\.\s+/, "");
}

function joinParagraph(lines: string[]): string {
  return lines.reduce((text, line, index) => {
    const value = line.trim();
    if (index === 0) return value;
    const previous = lines[index - 1] ?? "";
    return `${text}${previous.endsWith("  ") ? "\n" : " "}${value}`;
  }, "");
}

function parseDocument(source: string): ParsedDocument {
  const sections: LegalSection[] = [];
  const intro: LegalBlock[] = [];
  let current: LegalSection | null = null;
  let updated = "";
  let version = "";
  let metaAllowed = true;
  let paragraph: string[] = [];
  let list: LegalList | null = null;
  let lastItems: Array<LegalListItem | undefined> = [];
  let tableLines: string[] = [];

  const pushBlock = (block: LegalBlock) => {
    if (current) current.blocks.push(block);
    else intro.push(block);
  };

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const text = joinParagraph(paragraph);
    if (text) pushBlock({ kind: "paragraph", text });
    paragraph = [];
  };

  const flushList = () => {
    if (!list) return;
    if (list.items.length > 0) {
      pushBlock({ kind: "list", ordered: list.ordered, items: list.items });
    }
    list = null;
    lastItems = [];
  };

  const flushTable = () => {
    if (!tableLines.length) return;
    const rows = tableLines
      .map((line) => line.trim())
      .filter((line) => !/^\|?[\s:|-]+\|?$/.test(line))
      .map((line) =>
        line
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim()),
      )
      .filter((row) => row.length > 0);
    if (rows.length > 0) {
      const [headers = [], ...body] = rows;
      pushBlock({ kind: "table", headers, rows: body });
    }
    tableLines = [];
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
    flushTable();
  };

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trimEnd();

    if (line.trim().startsWith("|")) {
      flushParagraph();
      flushList();
      tableLines.push(line);
      metaAllowed = false;
      continue;
    }
    if (tableLines.length) flushTable();

    if (!line.trim()) {
      flushAll();
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushAll();
      const level = heading[1]?.length ?? 1;
      const text = (heading[2] ?? "").trim();
      if (level === 1) continue;
      metaAllowed = false;
      if (level === 2) {
        current = {
          id: `legal-${sections.length + 1}`,
          number: sections.length + 1,
          title: stripNumber(text),
          blocks: [],
        };
        sections.push(current);
      } else {
        pushBlock({ kind: "heading", text });
      }
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      flushAll();
      continue;
    }

    const meta = line.match(/^\*\*([^*]+):\*\*\s*(.+)$/);
    if (meta && metaAllowed && !current) {
      const label = (meta[1] ?? "").toLowerCase();
      const value = (meta[2] ?? "").trim();
      if (/updated|atualiz|actualiz/.test(label)) updated = value;
      else if (/version|vers[ãá]o|versi[óo]n/.test(label)) version = value;
      else if (!updated) updated = value;
      else if (!version) version = value;
      continue;
    }

    const boldHeading = line.match(/^\*\*(.+?)\*\*\s*$/);
    if (boldHeading && !(boldHeading[1] ?? "").trim().endsWith(":")) {
      flushAll();
      metaAllowed = false;
      pushBlock({ kind: "heading", text: (boldHeading[1] ?? "").trim() });
      continue;
    }

    const item = line.match(/^(\s*)([-*]|\d+\.)\s+(.+)$/);
    if (item) {
      flushParagraph();
      metaAllowed = false;
      const indent = item[1]?.length ?? 0;
      const marker = item[2] ?? "-";
      const text = item[3] ?? "";
      const isOrdered = /^\d/.test(marker);
      const depth = Math.min(Math.floor(indent / 2), 3);

      if (!list) list = { ordered: isOrdered, items: [] };

      if (depth === 0) {
        if (list.ordered !== isOrdered) {
          flushList();
          list = { ordered: isOrdered, items: [] };
        }
        const listItem: LegalListItem = { text, children: null };
        list.items.push(listItem);
        lastItems = [listItem];
        continue;
      }

      let parentDepth = depth - 1;
      while (parentDepth >= 0 && !lastItems[parentDepth]) parentDepth -= 1;
      const parent = parentDepth >= 0 ? lastItems[parentDepth] : undefined;

      if (!parent) {
        const listItem: LegalListItem = { text, children: null };
        list.items.push(listItem);
        lastItems = [listItem];
        continue;
      }

      if (!parent.children) parent.children = { ordered: isOrdered, items: [] };
      const listItem: LegalListItem = { text, children: null };
      parent.children.items.push(listItem);
      lastItems = lastItems.slice(0, parentDepth + 1);
      lastItems[parentDepth + 1] = listItem;
      continue;
    }

    flushList();
    metaAllowed = false;
    paragraph.push(rawLine);
  }

  flushAll();
  return { updated, version, intro, sections };
}

function renderInline(text: string): ReactNode[] {
  const tokens = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*|\n)/g;

  return text
    .split(tokens)
    .filter(Boolean)
    .map((token, index) => {
      const key = `${index}-${token.slice(0, 12)}`;

      if (token === "\n") return <br key={key} />;

      if (token.startsWith("**") && token.endsWith("**")) {
        return (
          <strong key={key} className="font-semibold text-foreground">
            {token.slice(2, -2)}
          </strong>
        );
      }

      if (token.startsWith("`") && token.endsWith("`")) {
        return (
          <code
            key={key}
            className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em] text-foreground"
          >
            {token.slice(1, -1)}
          </code>
        );
      }

      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        const label = link[1] ?? "";
        const href = link[2] ?? "#";
        const external = /^https?:\/\//.test(href);
        return (
          <a
            key={key}
            href={href}
            className="font-medium text-primary underline decoration-primary/35 underline-offset-4 transition-colors hover:text-primary-dark hover:decoration-primary/60"
            {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
          >
            {label}
          </a>
        );
      }

      if (token.startsWith("*") && token.endsWith("*")) {
        return <em key={key}>{token.slice(1, -1)}</em>;
      }

      return token;
    });
}

function splitLabel(text: string): { label: string; rest: string } | null {
  const match = text.match(/^\*\*([^*]+):\*\*\s*(.*)$/) ?? text.match(/^\*\*([^*]+)\*\*:\s*(.*)$/);
  if (!match) return null;
  return { label: (match[1] ?? "").trim(), rest: match[2] ?? "" };
}

function NestedList({ list }: { list: LegalList }) {
  const List = list.ordered ? "ol" : "ul";
  return (
    <List
      className={cn(
        "mt-2 space-y-2 border-l border-border pl-4 text-sm leading-7 text-muted-foreground",
        list.ordered ? "list-decimal pl-7 marker:font-semibold marker:text-primary" : "pl-4",
      )}
    >
      {list.items.map((item, index) => (
        <li key={index} className={cn("relative", !list.ordered && "pl-3")}>
          {!list.ordered && (
            <span
              aria-hidden="true"
              className="absolute left-0 top-[0.8rem] h-1 w-1 rounded-full bg-primary/45"
            />
          )}
          {renderInline(item.text)}
          {item.children && <NestedList list={item.children} />}
        </li>
      ))}
    </List>
  );
}

function LegalList({ block }: { block: Extract<LegalBlock, { kind: "list" }> }) {
  const labelled = !block.ordered && block.items.every((item) => splitLabel(item.text));

  if (labelled) {
    return (
      <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-card shadow-soft">
        {block.items.map((item, index) => {
          const parts = splitLabel(item.text);
          if (!parts) return null;
          return (
            <li
              key={index}
              className="grid gap-1.5 px-5 py-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-6 sm:px-6"
            >
              <span className="text-sm font-semibold leading-7 text-foreground">{parts.label}</span>
              <div className="min-w-0 text-sm leading-7 text-muted-foreground">
                {renderInline(parts.rest)}
                {item.children && <NestedList list={item.children} />}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  const List = block.ordered ? "ol" : "ul";

  return (
    <List
      className={cn(
        "space-y-2.5 text-sm leading-7 text-muted-foreground sm:text-[15px] sm:leading-8",
        block.ordered ? "list-decimal pl-5 marker:font-semibold marker:text-primary" : "pl-0",
      )}
    >
      {block.items.map((item, index) => (
        <li key={index} className={cn("relative", !block.ordered && "pl-5")}>
          {!block.ordered && (
            <span
              aria-hidden="true"
              className="absolute left-0 top-[0.75rem] h-1.5 w-1.5 rounded-full bg-primary/55"
            />
          )}
          {renderInline(item.text)}
          {item.children && <NestedList list={item.children} />}
        </li>
      ))}
    </List>
  );
}

function LegalTable({ block }: { block: Extract<LegalBlock, { kind: "table" }> }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-soft">
      <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/60">
            {block.headers.map((header, index) => (
              <th
                key={index}
                scope="col"
                className="px-4 py-3 text-xs font-semibold tracking-wider text-primary-dark uppercase"
              >
                {renderInline(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={cn(
                    "px-4 py-3 align-top leading-6",
                    cellIndex === 0 ? "font-medium text-foreground" : "text-muted-foreground",
                  )}
                >
                  {renderInline(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LegalBlockView({ block }: { block: LegalBlock }) {
  if (block.kind === "heading") {
    return (
      <h3 className="pt-3 font-display text-lg font-semibold leading-snug tracking-tight text-foreground sm:text-xl">
        {renderInline(block.text)}
      </h3>
    );
  }

  if (block.kind === "paragraph") {
    return (
      <p className="text-sm leading-7 text-muted-foreground sm:text-[15px] sm:leading-8">
        {renderInline(block.text)}
      </p>
    );
  }

  if (block.kind === "table") return <LegalTable block={block} />;

  return <LegalList block={block} />;
}

export function LegalDocumentPage({ kind }: { kind: LegalPageKind }) {
  const language = useLang();
  const t = useT();
  const content = documents[kind][language];
  const copy = pageCopy[language][kind];
  const parsed = useMemo(() => parseDocument(content), [content]);
  const sectionIds = useMemo(() => parsed.sections.map((section) => section.id), [parsed.sections]);
  const activeId = useActiveSection(sectionIds);

  const readingTime = useMemo(() => {
    const words = content
      .replace(/[#*`[\]()]/g, " ")
      .split(/\s+/)
      .filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  }, [content]);

  const meta = [
    parsed.updated ? `${t.legal.updated} · ${parsed.updated}` : "",
    parsed.version ? `${t.legal.version} ${parsed.version}` : "",
    t.legal.readingTime.replace("{count}", String(readingTime)),
  ].filter(Boolean);

  return (
    <div id="top" className="text-foreground">
      <LegalHero
        eyebrow={t.legal.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        meta={meta}
        active={kind}
      />

      <div className="sticky top-16 z-20 border-b border-border bg-background/95 backdrop-blur-md lg:hidden">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3">
          {parsed.sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                section.id === activeId
                  ? "border-primary/30 bg-primary-tint text-primary-dark"
                  : "border-border bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              {section.title}
            </a>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-12 px-5 pb-24 pt-10 sm:px-8 md:pt-14 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-16">
        <article className="min-w-0">
          <div className="max-w-[74ch]">
            {parsed.intro.length > 0 && (
              <div className="space-y-5">
                {parsed.intro.map((block, blockIndex) => (
                  <LegalBlockView key={blockIndex} block={block} />
                ))}
              </div>
            )}
            {parsed.sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className={cn(
                  "scroll-mt-32",
                  (index > 0 || parsed.intro.length > 0) && "mt-10 border-t border-border pt-10",
                )}
              >
                <div className="flex items-baseline gap-3 sm:gap-4">
                  <span className="font-mono text-[11px] font-medium tracking-wider text-primary/80">
                    {padNumber(section.number)}
                  </span>
                  <h2 className="font-display text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-[1.7rem]">
                    <a
                      href={`#${section.id}`}
                      className="group inline-flex items-baseline gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {section.title}
                      <span
                        aria-hidden="true"
                        className="select-none text-base font-normal text-primary/0 transition-colors group-hover:text-primary/50"
                      >
                        #
                      </span>
                    </a>
                  </h2>
                </div>
                <div className="mt-5 space-y-5 sm:pl-8">
                  {section.blocks.map((block, blockIndex) => (
                    <LegalBlockView key={blockIndex} block={block} />
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
            <a
              href="#top"
              className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
              {t.legal.backToTop}
            </a>
            <span className="text-xs text-muted-foreground">Hosanna · {parsed.updated}</span>
          </div>
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-8">
            <nav aria-label={t.legal.onThisPage}>
              <p className="text-[11px] font-bold uppercase tracking-widest text-primary-dark">
                {t.legal.onThisPage}
              </p>
              <ol className="mt-4 border-l border-border">
                {parsed.sections.map((section) => {
                  const active = section.id === activeId;
                  return (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        aria-current={active ? "location" : undefined}
                        className={cn(
                          "-ml-px block border-l-2 py-1.5 pl-4 text-sm transition-colors",
                          active
                            ? "border-primary font-semibold text-primary-dark"
                            : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                        )}
                      >
                        <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                          {padNumber(section.number)}
                        </span>
                        {section.title}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <LegalContactCard />
          </div>
        </aside>
      </div>
    </div>
  );
}
