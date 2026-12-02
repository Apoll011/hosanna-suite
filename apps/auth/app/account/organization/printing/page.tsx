// SPDX-License-Identifier: AGPL-3.0-only
import type { Metadata } from "next";

import { OrgPrintingPage } from "@/components/pages/organization/OrgPrintingPage";

export const metadata: Metadata = { title: "Printing" };

export default function Page() {
  return <OrgPrintingPage />;
}
