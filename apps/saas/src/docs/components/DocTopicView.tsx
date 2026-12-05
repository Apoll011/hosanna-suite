// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";

import { useI18n, type Language } from "@/lib/i18n";
import { applyRouteMeta, SITE_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { DocBlockView } from "./DocBlocks";
import { localize } from "../localize";
import type { DocBlock, DocTopic } from "../types";
import { DOC_TOPICS, docPath, getAdjacentTopics, getDocTopic } from "../registry";

const DATE_LOCALES: Record<Language, string> = { pt: "pt-PT", en: "en-GB", es: "es-ES" };

function blockWords(block: DocBlock): number {
  const count = (value: string) => value.split(/\s+/).filter(Boolean).length;
  const countLocalized = (value: Record<Language, string>) => count(value.pt);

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
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: [0, 0.1, 0.5] },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [ids]);

  return activeId;
}

function TopicNotFound() {
  const { t } = useI18n();
  return (
    <div className="relative z-10 bg-transparent px-5 pb-24 pt-52 text-white">
      <div className="mx-auto max-w-xl rounded-3xl border border-white/15 bg-slate-900/60 p-8 text-center backdrop-blur-md">
        <h1 className="font-display text-3xl font-semibold">{t("docs.notFoundTitle")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/75">{t("docs.notFoundDesc")}</p>
        <Link
          to="/docs"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white transition-colors hover:border-cyan-400/40 hover:text-cyan-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("docs.backToDocs")}
        </Link>
      </div>
    </div>
  );
}

export function DocTopicView({ slug }: { slug: string }) {
  const { t, language } = useI18n();
  const topic = getDocTopic(slug);
  const sectionIds = topic?.sections.map((section) => section.id) ?? [];
  const activeId = useActiveSection(sectionIds);
  const { previous, next } = getAdjacentTopics(slug);

  useEffect(() => {
    if (!topic) {
      applyRouteMeta({
        title: `${t("docs.notFoundTitle")} | ${t("docs.metaTitleSuffix")}`,
        description: t("docs.notFoundDesc"),
        url: `${SITE_URL}/docs`,
      });
      return;
    }
    applyRouteMeta({
      title: `${localize(topic.title, language)} | ${t("docs.metaTitleSuffix")}`,
      description: localize(topic.summary, language),
      url: `${SITE_URL}${docPath(topic.slug)}`,
    });
  }, [topic, language, t]);

  if (!topic) return <TopicNotFound />;

  const title = localize(topic.title, language);
  const updated = new Intl.DateTimeFormat(DATE_LOCALES[language], {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(topic.updated));

  return (
    <div className="relative z-10 bg-transparent text-white">
      <section className="overflow-hidden bg-transparent pb-10 pt-52 text-white md:pt-60">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <nav aria-label={t("docs.allDocs")} className="text-xs text-white/55">
            <Link to="/docs" className="transition-colors hover:text-cyan-200">
              {t("docs.allDocs")}
            </Link>
            <span aria-hidden="true" className="mx-2">
              /
            </span>
            <span className="text-white/80">{title}</span>
          </nav>
          <h1 className="mt-4 font-display text-4xl leading-[1.05] tracking-tight text-white sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-white/80 md:text-lg">
            {localize(topic.summary, language)}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/55">
            <span>{t("docs.updated", { date: updated })}</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {t("docs.readTime", { count: readingMinutes(topic) })}
            </span>
          </div>
        </div>
      </section>

      <div className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/85 backdrop-blur-md lg:hidden">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3">
          {topic.sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="shrink-0 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/75 transition-colors hover:text-cyan-200"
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
                <div className="mb-3 pl-3 text-[11px] font-bold uppercase tracking-widest text-cyan-200/70">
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
                              ? "bg-cyan-500/15 font-semibold text-cyan-200"
                              : "font-medium text-white/60 hover:bg-white/5 hover:text-white",
                          )}
                        >
                          <span className="w-4 shrink-0 font-mono text-[11px] leading-5 text-white/40">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span>{localize(section.title, language)}</span>
                        </a>
                      </li>
                    );
                  })}
                </ol>
              </nav>

              <nav aria-label={t("docs.topicNav")}>
                <div className="mb-3 pl-3 text-[11px] font-bold uppercase tracking-widest text-white/40">
                  {t("docs.topicNav")}
                </div>
                <ul className="space-y-1 text-sm">
                  <li>
                    <Link
                      to="/docs"
                      className="block rounded-xl px-3 py-2 font-medium text-white/60 transition-colors hover:bg-white/5 hover:text-white"
                    >
                      {t("docs.allDocs")}
                    </Link>
                  </li>
                  {DOC_TOPICS.map((item) => (
                    <li key={item.slug}>
                      <Link
                        to="/docs/$slug"
                        params={{ slug: item.slug }}
                        aria-current={item.slug === slug ? "page" : undefined}
                        className={cn(
                          "block rounded-xl px-3 py-2 transition-colors",
                          item.slug === slug
                            ? "bg-white/10 font-semibold text-white"
                            : "font-medium text-white/60 hover:bg-white/5 hover:text-white",
                        )}
                      >
                        {localize(item.title, language)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </aside>

          <div className="min-w-0">
            <article className="space-y-14">
              {topic.sections.map((section) => (
                <section key={section.id} id={section.id} className="scroll-mt-28">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-white md:text-3xl">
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
              className="mt-16 grid gap-4 border-t border-white/10 pt-8 sm:grid-cols-2"
            >
              {previous ? (
                <Link
                  to="/docs/$slug"
                  params={{ slug: previous.slug }}
                  className="group rounded-2xl border border-white/15 bg-slate-900/60 p-5 transition-colors hover:border-cyan-400/40"
                >
                  <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-white/45">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("docs.previous")}
                  </span>
                  <span className="mt-2 block font-display text-base font-semibold text-white group-hover:text-cyan-200">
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
                  className="group rounded-2xl border border-white/15 bg-slate-900/60 p-5 text-right transition-colors hover:border-cyan-400/40 sm:col-start-2"
                >
                  <span className="flex items-center justify-end gap-2 text-[11px] font-semibold uppercase tracking-widest text-white/45">
                    {t("docs.next")}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="mt-2 block font-display text-base font-semibold text-white group-hover:text-cyan-200">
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
