// SPDX-License-Identifier: AGPL-3.0-only
import { Nav } from "@/components/hosanna/HosannaLanding";
import { CurtainLayout } from "@/components/ui/CurtainLayout";
import { DocsHome } from "@/docs/components/DocsHome";

export function Component() {
  return (
    <CurtainLayout className="text-white selection:bg-cyan-400/20">
      <Nav />
      <DocsHome />
    </CurtainLayout>
  );
}
