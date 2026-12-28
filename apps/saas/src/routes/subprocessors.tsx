// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { SubprocessorsPage } from "@/components/sections/SubprocessorsPage";
import { getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/subprocessors")({
  head: () => {
    const t = getDict();
    return pageHead({
      title: t.meta.subprocessorsTitle,
      description: t.meta.subprocessorsDesc,
      path: "/subprocessors",
    });
  },
  component: SubprocessorsPage,
});
