// SPDX-License-Identifier: AGPL-3.0-only
import type { Metadata } from "next";

import { FeaturesPage } from "@/components/pages/FeaturesPage";

export const metadata: Metadata = { title: "Features & support" };

export default function Page() {
  return <FeaturesPage />;
}
