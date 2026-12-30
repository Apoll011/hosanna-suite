// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { DocsHome } from "@/docs/components/DocsHome";
import { getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/docs/")({
  head: () => {
    const t = getDict();
    return pageHead({
      title: t.meta.docsTitle,
      description: t.meta.docsDesc,
      path: "/docs",
      keywords: "hosanna docs, chordpro guide, documentação hosanna, documentación hosanna",
    });
  },
  component: DocsHome,
});
