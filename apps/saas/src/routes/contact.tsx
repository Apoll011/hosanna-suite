// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { ContactPage } from "@/components/sections/ContactPage";
import { getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/contact")({
  head: () => {
    const t = getDict();
    return pageHead({
      title: t.meta.contactTitle,
      description: t.meta.contactDesc,
      path: "/contact",
      keywords: "contact hosanna, hosanna support, church software contact, contacto hosanna",
    });
  },
  component: ContactPage,
});
