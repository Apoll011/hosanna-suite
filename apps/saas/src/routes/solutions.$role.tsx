// SPDX-License-Identifier: AGPL-3.0-only
import { createFileRoute, notFound } from "@tanstack/react-router";

import { RolePage } from "@/components/sections/SimplePages";
import { isRoleId } from "@/data/products";
import { getDict } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/solutions/$role")({
  loader: ({ params }) => {
    if (!isRoleId(params.role)) throw notFound();
    return { role: params.role };
  },
  head: ({ loaderData, params }) => {
    const t = getDict();
    if (!loaderData) {
      return pageHead({
        title: t.common.notFoundTitle,
        description: t.common.notFoundBody,
        path: `/solutions/${params.role}`,
        noindex: true,
      });
    }
    const r = t.solutions.roles[loaderData.role];
    return pageHead({
      title: `${r.title} | Hosanna`,
      description: r.body,
      path: `/solutions/${loaderData.role}`,
      keywords: `${r.title}, hosanna solutions, church software`,
    });
  },
  component: RoleRoute,
  notFoundComponent: () => <p className="py-32 text-center text-muted-foreground">404</p>,
  errorComponent: () => <p className="py-32 text-center text-muted-foreground">Error</p>,
});

function RoleRoute() {
  const { role } = Route.useLoaderData();
  return <RolePage role={role} />;
}
