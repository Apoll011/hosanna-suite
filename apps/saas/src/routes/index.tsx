// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute } from "@tanstack/react-router";

import { AppShowcases } from "@/components/sections/AppShowcases";
import { Hero } from "@/components/sections/Hero";
import {
  FinalCta,
  Foundation,
  HomeFaq,
  Problem,
  SupportTheMission,
} from "@/components/sections/HomeMisc";
import { ProductInAction } from "@/components/sections/ProductInAction";
import { Workflow } from "@/components/sections/Workflow";
import { getDict } from "@/i18n";
import { pageHead, SITE_KEYWORDS } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => {
    const t = getDict();
    return pageHead({
      title: t.meta.homeTitle,
      description: t.meta.homeDesc,
      path: "/",
      keywords: SITE_KEYWORDS,
    });
  },
  component: Home,
});

function Home() {
  return (
    <>
      <Hero />
      <Problem />
      <AppShowcases />
      <Workflow />
      <ProductInAction />
      <Foundation />
      <HomeFaq />
      <SupportTheMission />
      <FinalCta />
    </>
  );
}
