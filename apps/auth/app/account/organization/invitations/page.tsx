// SPDX-License-Identifier: AGPL-3.0-only
import type { Metadata } from "next";
import { OrgMembersPage } from "@/components/pages/organization/OrgMembersPage";

export const metadata: Metadata = { title: "Invitations" };

export default function Page() {
  return <OrgMembersPage initialSubTab="invites" />;
}
