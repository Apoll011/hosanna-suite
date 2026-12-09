// SPDX-License-Identifier: AGPL-3.0-only
import type { Metadata } from "next";

import { OrgReportsPage } from "@/components/pages/organization/OrgReportsPage";

export const metadata: Metadata = { title: "CCLI reports" };

export default function Page() {
  return <OrgReportsPage />;
}
