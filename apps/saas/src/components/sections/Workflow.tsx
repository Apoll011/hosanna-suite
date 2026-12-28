// SPDX-License-Identifier: AGPL-3.0-only
import { ProductMark } from "@/components/products/ProductMark";
import { type ProductId, getProduct } from "@/data/products";
import { useT } from "@/i18n";

import { Container, Heading } from "./Section";

const stepApps: ProductId[] = ["planning", "music", "planning"];

export function Workflow() {
  const t = useT();
  return (
    <section className="border-y border-border bg-card py-20 lg:py-28">
      <Container>
        <Heading title={t.home.flowTitle} body={t.home.flowBody} className="reveal" />
        <ol className="relative mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
          <span
            aria-hidden="true"
            className="absolute top-6 right-[10%] left-[10%] hidden h-px bg-border lg:block"
          />
          {t.home.flowSteps.map((s, i) => {
            const p = getProduct(stepApps[i] ?? "planning");
            return (
              <li
                key={s.t}
                className="reveal relative grid grid-cols-[auto_minmax(0,1fr)] gap-4 lg:grid-cols-1"
              >
                <div className="flex items-center gap-2 lg:flex-col lg:items-start">
                  {p ? (
                    <span className="relative bg-card">
                      <ProductMark product={p} size={48} />
                    </span>
                  ) : null}
                </div>
                <div>
                  <p className="font-chord text-xs text-muted-foreground">
                    0{i + 1} · {p ? t.products[p.id].name : ""}
                  </p>
                  <p className="mt-1 font-ui text-base font-semibold text-foreground">{s.t}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.b}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
