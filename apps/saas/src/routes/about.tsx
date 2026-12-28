// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { AboutPage } from "@/components/sections/SimplePages";
import { getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () => {
    const t = getDict();
    return pageHead({
      title: t.meta.aboutTitle,
      description: t.meta.aboutDesc,
      path: "/about",
      keywords: "about hosanna, open source church software, hosanna story, sobre hosanna",
    });
  },
  component: AboutPage,
});
