// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";

import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import { groupOrder, products } from "@/data/products";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** Products grouped by area of church life; shared by the desktop menu and the mobile menu. */
export function ProductsList({ onPick, compact }: { onPick?: () => void; compact?: boolean }) {
  const t = useT();
  return (
    <div className={cn("grid gap-x-6 gap-y-5", compact ? "grid-cols-1" : "grid-cols-2")}>
      {groupOrder.map((g) => (
        <div key={g}>
          <p className="px-2 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {t.groups[g]}
          </p>
          <div className="mt-1.5 flex flex-col">
            {products
              .filter((p) => p.group === g)
              .map((p) => (
                <Link
                  key={p.id}
                  to="/products/$productId"
                  params={{ productId: p.id }}
                  onClick={onPick}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-md p-2 hover:bg-accent"
                >
                  <ProductMark product={p} size={36} />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-ui text-sm font-semibold text-foreground">
                        {t.products[p.id].name}
                      </span>
                      <StatusBadge status={p.status} />
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                      {t.products[p.id].tagline}
                    </span>
                  </span>
                </Link>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
