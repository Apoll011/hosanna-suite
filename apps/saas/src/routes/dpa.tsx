// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { LegalDocumentPage } from "@/components/sections/LegalDocumentPage";
import { getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/dpa")({
  head: () => {
    const t = getDict();
    return pageHead({
      title: t.meta.dpaTitle,
      description: t.meta.dpaDesc,
      path: "/dpa",
    });
  },
  component: () => <LegalDocumentPage kind="dpa" />,
});
