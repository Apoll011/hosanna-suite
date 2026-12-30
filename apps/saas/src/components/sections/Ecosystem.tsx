// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";

import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import { type ProductId, getProduct, products } from "@/data/products";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

import { Container, Heading } from "./Section";

export function Ecosystem() {
  const t = useT();
  const [active, setActive] = useState<ProductId>("music");
  const selected = getProduct(active);
  const copy = t.products[active];

  return (
    <section className="surface-night py-20 lg:py-28">
      <Container>
        <Heading
          invert
          eyebrow={t.home.ecoEyebrow}
          title={t.home.ecoTitle}
          body={t.home.ecoBody}
          className="reveal"
        />
        <div className="mt-12 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-8">
          <div className="reveal">
            <p className="mb-3 text-sm text-navy-muted">{t.home.ecoPick}</p>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActive(p.id)}
                  aria-pressed={active === p.id}
                  className={cn(
                    "grid min-h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                    active === p.id
                      ? "bg-navy-foreground text-foreground shadow-lift"
                      : "panel-night hover:bg-navy-raised",
                  )}
                >
                  <ProductMark product={p} size={36} />
                  <span className="min-w-0">
                    <span className="block truncate font-ui text-sm font-semibold">
                      {t.products[p.id].name}
                    </span>
                    <span
                      className={cn(
                        "block truncate text-[11px]",
                        active === p.id ? "text-muted-foreground" : "text-navy-muted",
                      )}
                    >
                      <span className="hidden sm:inline">{t.groups[p.group]} · </span>
                      {t.status[p.status]}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {selected ? (
            <div
              key={active}
              className="animate-rise panel-night rounded-xl p-6 sm:p-8 lg:p-10"
              aria-live="polite"
            >
              <div className="flex flex-wrap items-center gap-3">
                <ProductMark product={selected} size={52} />
                <div>
                  <p className="font-display text-2xl">{copy.name}</p>
                  <StatusBadge status={selected.status} className="mt-1" />
                </div>
              </div>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-navy-muted">
                {copy.summary}
              </p>
              <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {copy.capabilities.slice(0, 6).map((c) => (
                  <li key={c.t} className="flex gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-bright" />
                    {c.t}
                  </li>
                ))}
              </ul>
              <Link
                to="/products/$productId"
                params={{ productId: active }}
                className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-bright hover:text-navy-foreground"
              >
                {t.common.learnMore}: {copy.name}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
