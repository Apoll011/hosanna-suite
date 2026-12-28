// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { DocTopicView } from "@/docs/components/DocTopicView";
import { getDocTopic } from "@/docs/registry";
import { getActiveLocale, getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/docs/$slug")({
  head: ({ params }) => {
    const topic = getDocTopic(params.slug);
    const t = getDict();
    if (!topic) {
      return pageHead({
        title: t.common.notFoundTitle,
        description: t.common.notFoundBody,
        path: `/docs/${params.slug}`,
        noindex: true,
      });
    }
    const locale = getActiveLocale();
    return pageHead({
      title: `${topic.title[locale]} | ${t.meta.docsTitle.replace(/\s*\|\s*Hosanna.*$/, "")} | Hosanna`,
      description: topic.summary[locale],
      path: `/docs/${topic.slug}`,
      type: "article",
      keywords: "chordpro, hosanna docs, cifras, chords, songbook documentation",
    });
  },
  component: DocTopicRoute,
});

function DocTopicRoute() {
  const { slug } = Route.useParams();
  return <DocTopicView slug={slug} />;
}
