// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  LayoutGrid,
  Music2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

import { DOC_TOPICS } from "../registry";
import type { DocCategory, DocIconName } from "../types";
import { localize } from "../localize";
import { useDocsI18n } from "../i18n";

const ICONS = {
  book: BookOpen,
  music: Music2,
  sliders: SlidersHorizontal,
  layout: LayoutGrid,
} satisfies Record<DocIconName, typeof BookOpen>;

const CATEGORY_ORDER: DocCategory[] = ["music", "product"];

export function DocsHome() {
  const { t, language } = useDocsI18n();

  return (
    <div className="relative z-10 text-foreground">
      <section className="overflow-hidden pb-12 pt-16 md:pt-20">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-tint px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-primary-dark">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {t("docs.eyebrow")}
          </div>
          <h1 className="mt-5 font-display text-4xl leading-[1.05] tracking-tight text-foreground sm:text-5xl md:text-6xl">
            {t("docs.title")}
          </h1>
          <p className="mt-6 max-w-3xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {t("docs.subtitle")}
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            {t("docs.topicCount", { count: DOC_TOPICS.length })}
          </p>
        </div>
      </section>

      <section className="bg-transparent pb-24">
        <div className="mx-auto max-w-6xl space-y-14 px-5 pb-20 md:px-8">
          {CATEGORY_ORDER.map((category) => {
            const topics = DOC_TOPICS.filter((topic) => topic.category === category);
            if (topics.length === 0) return null;
            return (
              <div key={category}>
                <h2 className="mb-5 text-[11px] font-bold uppercase tracking-widest text-primary-dark">
                  {t(`docs.${category}`)}
                </h2>
                <div className="grid gap-5 sm:grid-cols-2">
                  {topics.map((topic) => {
                    const Icon = ICONS[topic.icon];
                    return (
                      <Link
                        key={topic.slug}
                        to="/docs/$slug"
                        params={{ slug: topic.slug }}
                        className="group flex h-full flex-col rounded-xl border border-border bg-card p-6 shadow-soft transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="inline-flex rounded-xl border border-primary/20 bg-primary-tint p-3 text-primary">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
                            {t("docs.sectionCount", { count: topic.sections.length })}
                          </span>
                        </div>
                        <h3 className="mt-5 font-display text-2xl font-semibold text-foreground group-hover:text-primary-dark">
                          {localize(topic.title, language)}
                        </h3>
                        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                          {localize(topic.summary, language)}
                        </p>
                        <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary">
                          {t("docs.openTopic")}
                          <ArrowRight
                            className="h-4 w-4 transition-transform group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-card p-6 sm:flex-row sm:items-center">
            <div className="inline-flex rounded-xl border border-border bg-muted p-3 text-muted-foreground">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-foreground">
                {t("docs.moreComing")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t("docs.moreComingDesc")}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
