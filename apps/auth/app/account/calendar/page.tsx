// SPDX-License-Identifier: AGPL-3.0-only
import type { Metadata } from "next";

import { PersonalCalendarPage } from "@/components/pages/PersonalCalendarPage";

export const metadata: Metadata = { title: "Calendar" };

export default function Page() {
  return <PersonalCalendarPage />;
}
