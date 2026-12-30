// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import { ProductPreview } from "@/components/previews/byProduct";
import { products } from "@/data/products";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

import { Container, ExternalLink, Heading, buttonStyles } from "./Section";

export function AppShowcases() {
  const t = useT();
  const live = products.filter((p) => p.status === "live");
  const soon = products.filter((p) => p.status === "soon");
  return (
    <section id="apps" className="scroll-mt-20 py-20 lg:py-28">
      <Container>
        <Heading
          eyebrow={t.home.exploreEyebrow}
          title={t.home.exploreTitle}
          body={t.home.exploreBody}
          className="reveal"
        />
        <div className="mt-14 grid gap-20">
          {live.map((p, i) => {
            const c = t.products[p.id];
            return (
              <article
                key={p.id}
                className="reveal grid items-center gap-10 lg:grid-cols-2 lg:gap-16"
              >
                <div className={cn(i % 2 === 1 && "lg:order-2")}>
                  <div className="flex flex-wrap items-center gap-3">
                    <ProductMark product={p} size={48} />
                    <div>
                      <h3 className="font-display text-3xl font-medium text-foreground">
                        {c.name}
                      </h3>
                      <p className="text-sm font-medium" style={{ color: p.accent }}>
                        {c.tagline}
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{c.summary}</p>
                  <ul className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {c.capabilities.slice(0, 4).map((cap) => (
                      <li key={cap.t} className="border-l-2 pl-3" style={{ borderColor: p.accent }}>
                        <p className="text-sm font-semibold text-foreground">{cap.t}</p>
                        <p className="text-sm text-muted-foreground">{cap.b}</p>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link
                      to="/products/$productId"
                      params={{ productId: p.id }}
                      className={buttonStyles.secondary}
                    >
                      {t.common.learnMore}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    {p.demoUrl ? (
                      <ExternalLink href={p.demoUrl} className={buttonStyles.link}>
                        {t.common.tryDemo}
                        <ArrowUpRight className="h-4 w-4" />
                      </ExternalLink>
                    ) : null}
                  </div>
                </div>
                <div className={cn("min-w-0", i % 2 === 1 && "lg:order-1")}>
                  <ProductPreview id={p.id} />
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-24 rounded-2xl border border-dashed border-border bg-secondary/50 p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status="soon" />
            <p className="text-sm text-muted-foreground">{t.common.soonNote}</p>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {soon.map((p) => {
              const c = t.products[p.id];
              return (
                <Link
                  key={p.id}
                  to="/products/$productId"
                  params={{ productId: p.id }}
                  className="group flex flex-col rounded-xl bg-card p-5 ring-1 ring-border transition-shadow hover:shadow-soft"
                >
                  <div className="flex items-center gap-3">
                    <ProductMark product={p} size={44} />
                    <div>
                      <p className="font-display text-xl text-foreground">{c.name}</p>
                      <p className="text-xs font-medium" style={{ color: p.accent }}>
                        {c.tagline}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 grow text-sm text-muted-foreground">{c.summary}</p>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-foreground group-hover:text-primary">
                    {t.common.learnMore}
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
