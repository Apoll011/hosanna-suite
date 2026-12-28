// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { SolutionsIndex } from "@/components/sections/SimplePages";
import { getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/solutions/")({
  head: () => {
    const t = getDict();
    return pageHead({
      title: t.meta.solutionsTitle,
      description: t.meta.solutionsDesc,
      path: "/solutions",
      keywords:
        "hosanna solutions, church software by role, worship team software, soluções hosanna, soluciones hosanna",
    });
  },
  component: SolutionsIndex,
});
