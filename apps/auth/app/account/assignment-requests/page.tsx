// SPDX-License-Identifier: AGPL-3.0-only
import type { Metadata } from "next";

import { AssignmentRequestsPage } from "@/components/pages/AssignmentRequestsPage";

export const metadata: Metadata = { title: "Assignment requests" };

export default function Page() {
  return <AssignmentRequestsPage />;
}
