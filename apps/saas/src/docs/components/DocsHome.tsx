// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, LayoutGrid, Music2, SlidersHorizontal } from "lucide-react";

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
      <section className="border-b border-border bg-background pb-12 pt-16 md:pt-20">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <p className="text-sm font-medium text-primary-dark">{t("docs.eyebrow")}</p>
          <h1 className="mt-3 font-display text-4xl leading-[1.05] tracking-tight text-foreground sm:text-5xl md:text-6xl">
            {t("docs.title")}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {t("docs.subtitle")}
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="mx-auto max-w-6xl space-y-16 px-5 md:px-8">
          {CATEGORY_ORDER.map((category) => {
            const topics = DOC_TOPICS.filter((topic) => topic.category === category);
            if (topics.length === 0) return null;
            return (
              <div
                key={category}
                className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12"
              >
                <div>
                  <h2 className="font-display text-2xl font-medium text-foreground">
                    {t(`docs.${category}`)}
                  </h2>
                </div>
                <div className="divide-y divide-border border-y border-border bg-card">
                  {topics.map((topic) => {
                    const Icon = ICONS[topic.icon];
                    return (
                      <Link
                        key={topic.slug}
                        to="/docs/$slug"
                        params={{ slug: topic.slug }}
                        className="group grid gap-4 p-5 transition-colors hover:bg-accent/50 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                            <h3 className="font-display text-xl font-medium text-foreground group-hover:text-primary-dark">
                              {localize(topic.title, language)}
                            </h3>
                            <span className="text-xs text-muted-foreground">
                              · {t("docs.sectionCount", { count: topic.sections.length })}
                            </span>
                          </div>
                          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                            {localize(topic.summary, language)}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-dark">
                          {t("docs.openTopic")}
                          <ArrowRight
                            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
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

          <div className="border-t border-border pt-8 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{t("docs.moreComing")}:</span>{" "}
            {t("docs.moreComingDesc")}
          </div>
        </div>
      </section>
    </div>
  );
}
