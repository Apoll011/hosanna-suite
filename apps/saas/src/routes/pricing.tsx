// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { PricingPage } from "@/components/sections/PricingPage";
import { getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/pricing")({
  head: () => {
    const t = getDict();
    return pageHead({
      title: t.meta.pricingTitle,
      description: t.meta.pricingDesc,
      path: "/pricing",
      keywords: "hosanna pricing, church software pricing, preços hosanna, precios hosanna",
    });
  },
  component: PricingPage,
});
