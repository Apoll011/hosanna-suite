// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  LayoutGrid,
  Music2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { applyRouteMeta, SITE_URL } from "@/lib/seo";
import { DOC_TOPICS } from "../registry";
import type { DocCategory, DocIconName } from "../types";
import { localize } from "../localize";

const ICONS = {
  book: BookOpen,
  music: Music2,
  sliders: SlidersHorizontal,
  layout: LayoutGrid,
} satisfies Record<DocIconName, typeof BookOpen>;

const CATEGORY_ORDER: DocCategory[] = ["music", "product"];

export function DocsHome() {
  const { t, language } = useI18n();

  useEffect(() => {
    applyRouteMeta({
      title: `${t("docs.title")} | Hosanna`,
      description: t("docs.metaDescription"),
      url: `${SITE_URL}/docs`,
    });
  }, [t]);

  return (
    <div className="relative z-10 bg-transparent text-white">
      <section className="overflow-hidden bg-transparent pb-12 pt-52 text-white md:pt-60">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-950/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-cyan-200">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {t("docs.eyebrow")}
          </div>
          <h1 className="mt-5 font-display text-4xl leading-[1.05] tracking-tight text-white sm:text-5xl md:text-6xl">
            {t("docs.title")}
          </h1>
          <p className="mt-6 max-w-3xl text-base leading-relaxed text-white/80 md:text-lg">
            {t("docs.subtitle")}
          </p>
          <p className="mt-4 text-xs text-white/50">
            {t("docs.topicCount", { count: DOC_TOPICS.length })}
          </p>
        </div>
      </section>

      <section className="bg-transparent pb-24">
        <div className="mx-auto max-w-6xl space-y-14 px-5 md:px-8">
          {CATEGORY_ORDER.map((category) => {
            const topics = DOC_TOPICS.filter((topic) => topic.category === category);
            if (topics.length === 0) return null;
            return (
              <div key={category}>
                <h2 className="mb-5 text-[11px] font-bold uppercase tracking-widest text-cyan-200/70">
                  {t(`docs.categories.${category}`)}
                </h2>
                <div className="grid gap-5 sm:grid-cols-2">
                  {topics.map((topic) => {
                    const Icon = ICONS[topic.icon];
                    return (
                      <Link
                        key={topic.slug}
                        to="/docs/$slug"
                        params={{ slug: topic.slug }}
                        className="group flex h-full flex-col rounded-3xl border border-white/15 bg-slate-900/60 p-6 backdrop-blur-md transition-colors hover:border-cyan-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="inline-flex rounded-2xl border border-cyan-500/30 bg-cyan-950/60 p-3 text-cyan-300">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <span className="text-[11px] font-medium uppercase tracking-widest text-white/40">
                            {t("docs.sectionCount", { count: topic.sections.length })}
                          </span>
                        </div>
                        <h3 className="mt-5 font-display text-2xl font-semibold text-white group-hover:text-cyan-200">
                          {localize(topic.title, language)}
                        </h3>
                        <p className="mt-2 flex-1 text-sm leading-relaxed text-white/75">
                          {localize(topic.summary, language)}
                        </p>
                        <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300">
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

          <div className="flex flex-col gap-3 rounded-3xl border border-dashed border-white/15 bg-white/[0.03] p-6 sm:flex-row sm:items-center">
            <div className="inline-flex rounded-2xl border border-white/15 bg-white/5 p-3 text-white/60">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                {t("docs.moreComing")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-white/65">
                {t("docs.moreComingDesc")}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
