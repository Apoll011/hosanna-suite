// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/chordpro")({
  beforeLoad: () => {
    throw redirect({ to: "/docs/$slug", params: { slug: "chordpro" }, replace: true });
  },
});
