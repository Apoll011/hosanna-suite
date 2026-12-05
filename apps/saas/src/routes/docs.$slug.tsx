// SPDX-License-Identifier: AGPL-3.0-only
import { useLocation } from "@tanstack/react-router";

import { Nav } from "@/components/hosanna/HosannaLanding";
import { CurtainLayout } from "@/components/ui/CurtainLayout";
import { DocTopicView } from "@/docs/components/DocTopicView";

export function Component() {
  const { pathname } = useLocation();
  const slug = pathname.replace(/^\/docs\/?/, "").replace(/\/$/, "");

  return (
    <CurtainLayout className="text-white selection:bg-cyan-400/20">
      <Nav />
      <DocTopicView slug={slug} />
    </CurtainLayout>
  );
}
