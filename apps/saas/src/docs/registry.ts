// SPDX-License-Identifier: AGPL-3.0-only
import type { DocTopic } from "./types";

const modules = import.meta.glob<{ topic: DocTopic }>("./topics/*.doc.ts", { eager: true });

export const DOC_TOPICS: DocTopic[] = Object.values(modules)
  .map((module) => module.topic)
  .filter((topic): topic is DocTopic => Boolean(topic))
  .toSorted((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

export function getDocTopic(slug: string): DocTopic | undefined {
  return DOC_TOPICS.find((topic) => topic.slug === slug);
}

export function getAdjacentTopics(slug: string): {
  previous: DocTopic | undefined;
  next: DocTopic | undefined;
} {
  const index = DOC_TOPICS.findIndex((topic) => topic.slug === slug);
  if (index === -1) return { previous: undefined, next: undefined };
  return {
    previous: DOC_TOPICS[index - 1],
    next: DOC_TOPICS[index + 1],
  };
}

export function docPath(slug: string): `/docs/${string}` {
  return `/docs/${slug}`;
}

export const DOC_TOPIC_PATHS = DOC_TOPICS.map((topic) => docPath(topic.slug));
