// SPDX-License-Identifier: AGPL-3.0-only
import { useMemo, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";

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

type LegalPageKind = "privacy" | "terms";

const documents: Record<LegalPageKind, Record<Locale, string>> = {
  privacy: { en: privacyEn, pt: privacyPt, es: privacyEs },
  terms: { en: termsEn, pt: termsPt, es: termsEs },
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
  },
};

type LegalListItem = { text: string; children: LegalListItem[] };

type LegalBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: LegalListItem[] };

type LegalSection = {
  id: string;
  number: number;
  title: string;
  blocks: LegalBlock[];
};

type ParsedDocument = { updated: string; sections: LegalSection[] };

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
  let current: LegalSection | null = null;
  let updated = "";
  let paragraph: string[] = [];
  let roots: LegalListItem[] = [];
  let stack: LegalListItem[][] = [];
  let ordered = false;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const text = joinParagraph(paragraph);
    if (text && current) current.blocks.push({ kind: "paragraph", text });
    paragraph = [];
  };

  const flushList = () => {
    if (!roots.length) return;
    if (current) current.blocks.push({ kind: "list", ordered, items: roots });
    roots = [];
    stack = [];
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
  };

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trimEnd();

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
      if (level === 2) {
        current = {
          id: `legal-${sections.length + 1}`,
          number: sections.length + 1,
          title: stripNumber(text),
          blocks: [],
        };
        sections.push(current);
      } else if (current) {
        current.blocks.push({ kind: "heading", text });
      }
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      flushAll();
      continue;
    }

    const meta = line.match(/^\*\*[^*]+:\*\*\s*(.+)$/);
    if (meta && !current) {
      updated = (meta[1] ?? "").trim();
      continue;
    }

    const boldHeading = line.match(/^\*\*(.+?)\*\*\s*$/);
    if (boldHeading && current && !(boldHeading[1] ?? "").trim().endsWith(":")) {
      flushAll();
      current.blocks.push({ kind: "heading", text: (boldHeading[1] ?? "").trim() });
      continue;
    }

    const item = line.match(/^(\s*)([-*]|\d+\.)\s+(.+)$/);
    if (item) {
      flushParagraph();
      const indent = item[1]?.length ?? 0;
      const marker = item[2] ?? "-";
      const text = item[3] ?? "";
      const isOrdered = /^\d/.test(marker);

      if (!roots.length || isOrdered !== ordered) {
        flushList();
        ordered = isOrdered;
        roots = [];
        stack = [roots];
      }

      const depth = Math.min(Math.floor(indent / 2), 3);
      while (stack.length > depth + 1) stack.pop();
      while (stack.length < depth + 1) {
        const parentList = stack[stack.length - 1];
        const parent = parentList?.[parentList.length - 1];
        if (parent) {
          parent.children = [];
          stack.push(parent.children);
        } else {
          const empty: LegalListItem[] = [];
          stack.push(empty);
        }
      }

      stack[stack.length - 1]?.push({ text, children: [] });
      continue;
    }

    flushList();
    paragraph.push(rawLine);
  }

  flushAll();
  return { updated, sections };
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

function NestedList({ items }: { items: LegalListItem[] }) {
  return (
    <ul className="mt-2 space-y-2 border-l border-border pl-4">
      {items.map((item, index) => (
        <li key={index} className="relative pl-3 text-sm leading-7 text-muted-foreground">
          <span
            aria-hidden="true"
            className="absolute left-0 top-[0.8rem] h-1 w-1 rounded-full bg-primary/45"
          />
          {renderInline(item.text)}
          {item.children.length > 0 && <NestedList items={item.children} />}
        </li>
      ))}
    </ul>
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
                {item.children.length > 0 && <NestedList items={item.children} />}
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
          {item.children.length > 0 && <NestedList items={item.children} />}
        </li>
      ))}
    </List>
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
            {parsed.sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className={cn("scroll-mt-32", index > 0 && "mt-10 border-t border-border pt-10")}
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
