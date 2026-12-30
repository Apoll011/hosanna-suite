// SPDX-License-Identifier: AGPL-3.0-only
import type { CSSProperties } from "react";

import type { Product, ProductStatus } from "@/data/products";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export function accentStyle(product: Product): CSSProperties & Record<`--${string}`, string> {
  return { "--a": product.accent, "--a-tint": product.tint };
}

/** `round` is for marks inside pills and rows of chips, where a square tile looks out of place. */
export function ProductMark({
  product,
  size = 40,
  className,
  round = false,
}: {
  product: Product;
  size?: number;
  className?: string | undefined;
  round?: boolean;
}) {
  const t = useT();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden bg-card ring-1 ring-border",
        round ? "rounded-full" : "rounded-[22%]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <img
        src={product.mark}
        alt={`Hosanna ${t.products[product.id].name}`}
        width={size}
        height={size}
        loading="lazy"
        className={cn("h-full w-full", round ? "scale-[0.76] object-contain" : "object-cover")}
      />
    </span>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: ProductStatus | "planned";
  className?: string | undefined;
}) {
  const t = useT();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium tracking-wide",
        status === "live"
          ? "bg-primary-tint text-primary-dark"
          : "bg-muted text-muted-foreground ring-1 ring-border ring-inset",
        className,
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          status === "live" ? "bg-primary" : "border border-muted-foreground",
        )}
      />
      {t.status[status]}
    </span>
  );
}
