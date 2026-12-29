// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import { ExternalLink } from "@/components/sections/Section";
import { links } from "@/config/links";
import { groupOrder, products, type ProductGroup } from "@/data/products";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

function CategoryBlock({
  group,
  onPick,
}: {
  group: ProductGroup;
  onPick?: (() => void) | undefined;
}) {
  const t = useT();
  const items = products.filter((p) => p.group === group);
  if (items.length === 0) return null;

  return (
    <div>
      <p className="border-b border-border pb-2 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {t.groups[group]}
      </p>
      <div className="mt-2.5 flex flex-col gap-1">
        {items.map((p) => (
          <Link
            key={p.id}
            to="/products/$productId"
            params={{ productId: p.id }}
            onClick={onPick}
            className="group grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl p-2 transition-colors hover:bg-accent"
          >
            <ProductMark product={p} size={36} />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-ui text-sm font-semibold text-foreground group-hover:text-primary-dark">
                  {t.products[p.id].name}
                </span>
                {p.status === "soon" ? <StatusBadge status="soon" /> : null}
              </span>
              <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                {t.products[p.id].tagline}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Products grouped by category; shared by the desktop mega-menu and the mobile menu. */
export function ProductsList({ onPick, compact }: { onPick?: () => void; compact?: boolean }) {
  const t = useT();

  if (compact) {
    return (
      <div className="grid grid-cols-1 gap-5">
        {groupOrder.map((g) => (
          <CategoryBlock key={g} group={g} onPick={onPick} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_272px]">
      <div className="grid grid-cols-3 gap-x-6 p-6 lg:gap-x-8 lg:p-7">
        <CategoryBlock group="worship" onPick={onPick} />
        <div className="space-y-6">
          <CategoryBlock group="operations" onPick={onPick} />
          <CategoryBlock group="people" onPick={onPick} />
        </div>
        <div className="space-y-6">
          <CategoryBlock group="stewardship" onPick={onPick} />
          <CategoryBlock group="platform" onPick={onPick} />
        </div>
      </div>

      <div className="flex flex-col justify-between border-l border-border bg-secondary/50 p-6">
        <div>
          <p className="border-b border-border pb-2 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {t.common.exploreApps}
          </p>
          <div className="mt-3 flex flex-col gap-1">
            <ExternalLink
              href={links.musicDemo}
              className="group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-card"
            >
              <span>{t.home.ctaMusicDemo}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </ExternalLink>
            <ExternalLink
              href={links.planningDemo}
              className="group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-card"
            >
              <span>{t.home.ctaPlanningDemo}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </ExternalLink>
            <Link
              to="/docs"
              onClick={onPick}
              className="group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-card"
            >
              <span>{t.footer.docs}</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/solutions"
              onClick={onPick}
              className="group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-card"
            >
              <span>{t.nav.solutions}</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/pricing"
              onClick={onPick}
              className="group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-card"
            >
              <span>{t.nav.pricing}</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        <ExternalLink
          href={links.githubSuite}
          className={cn(
            "mt-6 flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary-dark",
          )}
        >
          <span>{t.about.openSourceSuiteCta}</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
        </ExternalLink>
      </div>
    </div>
  );
}
