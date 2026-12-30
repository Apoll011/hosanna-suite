// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";

import type { Locale } from "@/i18n";
import { useDocsI18n } from "../i18n";
import { cn } from "@/lib/utils";
import { DocBlockView } from "./DocBlocks";
import { localize } from "../localize";
import type { DocBlock, DocTopic } from "../types";
import { getAdjacentTopics, getDocTopic } from "../registry";

const DATE_LOCALES: Record<Locale, string> = { pt: "pt-PT", en: "en-GB", es: "es-ES" };

function countWords(value: string): number {
  return value.split(/\s+/).filter(Boolean).length;
}

function blockWords(block: DocBlock): number {
  const count = countWords;
  const countLocalized = (value: Record<Locale, string>) => count(value.pt);

  switch (block.kind) {
    case "paragraph":
      return countLocalized(block.text);
    case "list":
      return block.items.reduce((total, item) => total + countLocalized(item), 0);
    case "callout":
      return countLocalized(block.title) + countLocalized(block.text);
    case "cards":
      return block.items.reduce(
        (total, item) => total + countLocalized(item.title) + countLocalized(item.text),
        0,
      );
    case "table":
      return block.rows.reduce(
        (total, row) =>
          total +
          row.reduce(
            (rowTotal, cell) =>
              rowTotal + (typeof cell === "string" ? count(cell) : countLocalized(cell)),
            0,
          ),
        0,
      );
    case "directives":
      return block.groups.reduce(
        (total, group) =>
          total +
          group.entries.reduce(
            (groupTotal, entry) =>
              groupTotal + countLocalized(entry.description) + count(entry.example),
            0,
          ),
        0,
      );
    default:
      return 0;
  }
}

function readingMinutes(topic: DocTopic): number {
  const words = topic.sections.reduce(
    (total, section) =>
      total +
      section.title.pt.split(/\s+/).filter(Boolean).length +
      section.blocks.reduce((sectionTotal, block) => sectionTotal + blockWords(block), 0),
    0,
  );
  return Math.max(1, Math.round(words / 200));
}

function useActiveSection(ids: string[]): string | null {
  const [activeId, setActiveId] = useState<string | null>(ids[0] ?? null);

  useEffect(() => {
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .toSorted((a, b) => b.intersectionRatio - a.intersectionRatio);
        const current = visible[0]?.target;
        if (current instanceof HTMLElement) setActiveId(current.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: [0, 0.1, 0.5] },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [ids]);

  return activeId;
}

function TopicNotFound() {
  const { t } = useDocsI18n();
  return (
    <div className="relative z-10 bg-transparent px-5 pb-24 pt-16 text-foreground md:pt-20">
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        <h1 className="font-display text-3xl font-semibold">{t("docs.notFoundTitle")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {t("docs.notFoundDesc")}
        </p>
        <Link
          to="/docs"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary-dark"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("docs.backToDocs")}
        </Link>
      </div>
    </div>
  );
}

export function DocTopicView({ slug }: { slug: string }) {
  const { t, language } = useDocsI18n();
  const topic = getDocTopic(slug);
  const sectionIds = topic?.sections.map((section) => section.id) ?? [];
  const activeId = useActiveSection(sectionIds);
  const { previous, next } = getAdjacentTopics(slug);

  if (!topic) return <TopicNotFound />;

  const title = localize(topic.title, language);
  const updated = new Intl.DateTimeFormat(DATE_LOCALES[language], {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(topic.updated));

  return (
    <div className="relative z-10 bg-transparent text-foreground">
      <section className="overflow-hidden pb-10 pt-16 text-foreground md:pt-20">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <nav aria-label={t("docs.allDocs")} className="text-xs text-muted-foreground">
            <Link to="/docs" className="transition-colors hover:text-primary-dark">
              {t("docs.allDocs")}
            </Link>
            <span aria-hidden="true" className="mx-2">
              /
            </span>
            <span className="text-muted-foreground">{title}</span>
          </nav>
          <h1 className="mt-4 font-display text-4xl leading-[1.05] tracking-tight text-foreground sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {localize(topic.summary, language)}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span>{t("docs.updated", { date: updated })}</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {t("docs.readTime", { count: readingMinutes(topic) })}
            </span>
          </div>
        </div>
      </section>

      <div className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-md lg:hidden">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3">
          {topic.sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="shrink-0 rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary-dark"
            >
              {localize(section.title, language)}
            </a>
          ))}
        </div>
      </div>

      <section className="bg-transparent pb-24 pt-10 md:pt-14">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:px-8 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-14">
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-9">
              <nav aria-label={t("docs.inThisPage")}>
                <div className="mb-3 pl-3 text-[11px] font-bold uppercase tracking-widest text-primary-dark">
                  {t("docs.inThisPage")}
                </div>
                <ol className="space-y-1">
                  {topic.sections.map((section, index) => {
                    const active = section.id === activeId;
                    return (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          aria-current={active ? "location" : undefined}
                          className={cn(
                            "flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors",
                            active
                              ? "bg-primary-tint font-semibold text-primary-dark"
                              : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          <span className="w-4 shrink-0 font-mono text-[11px] leading-5 text-muted-foreground">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span>{localize(section.title, language)}</span>
                        </a>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </div>
          </aside>

          <div className="min-w-0">
            <article className="space-y-14">
              {topic.sections.map((section) => (
                <section key={section.id} id={section.id} className="scroll-mt-28">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                    {localize(section.title, language)}
                  </h2>
                  <div className="mt-6 space-y-5">
                    {section.blocks.map((block, index) => (
                      <DocBlockView key={index} block={block} />
                    ))}
                  </div>
                </section>
              ))}
            </article>

            <nav
              aria-label={t("docs.topicNav")}
              className="mt-16 grid gap-4 border-t border-border pt-8 sm:grid-cols-2"
            >
              {previous ? (
                <Link
                  to="/docs/$slug"
                  params={{ slug: previous.slug }}
                  className="group rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
                >
                  <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("docs.previous")}
                  </span>
                  <span className="mt-2 block font-display text-base font-semibold text-foreground group-hover:text-primary-dark">
                    {localize(previous.title, language)}
                  </span>
                </Link>
              ) : (
                <span aria-hidden="true" />
              )}
              {next && (
                <Link
                  to="/docs/$slug"
                  params={{ slug: next.slug }}
                  className="group rounded-2xl border border-border bg-card p-5 text-right transition-colors hover:border-primary/50 sm:col-start-2"
                >
                  <span className="flex items-center justify-end gap-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {t("docs.next")}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="mt-2 block font-display text-base font-semibold text-foreground group-hover:text-primary-dark">
                    {localize(next.title, language)}
                  </span>
                </Link>
              )}
            </nav>
          </div>
        </div>
      </section>
    </div>
  );
}
