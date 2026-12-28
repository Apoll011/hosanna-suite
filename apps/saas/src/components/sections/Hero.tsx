// SPDX-License-Identifier: AGPL-3.0-only
import { ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { ProductMark } from "@/components/products/ProductMark";
import { DemoScreenshot, demoScreenshots } from "@/components/previews/DemoScreenshot";
import { links } from "@/config/links";
import { products } from "@/data/products";
import { useT } from "@/i18n";

import { Container, Eyebrow, ExternalLink, buttonStyles } from "./Section";

export function Hero() {
  const t = useT();
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[620px] bg-[radial-gradient(60%_60%_at_70%_20%,var(--primary-tint),transparent)]" />
      <Container className="relative grid gap-14 pt-14 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:pt-20 lg:pb-28">
        <div className="animate-rise">
          <Eyebrow>{t.home.heroEyebrow}</Eyebrow>
          <h1 className="mt-4 font-display text-[2.7rem] leading-[1.02] font-medium tracking-tight text-balance text-foreground sm:text-6xl lg:text-[3.5rem] xl:text-[4.4rem]">
            {t.home.heroTitle}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            {t.home.heroBody}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ExternalLink href={links.getStarted} className={buttonStyles.primary}>
              {t.home.heroPrimary}
              <ArrowRight className="h-4 w-4" />
            </ExternalLink>
            <Link to="/" hash="apps" className={buttonStyles.secondary}>
              {t.home.heroSecondary}
            </Link>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-2">
            {products.map((p) => (
              <Link
                key={p.id}
                to="/products/$productId"
                params={{ productId: p.id }}
                className={
                  p.status === "soon" ? "opacity-60 transition-opacity hover:opacity-100" : ""
                }
                aria-label={t.products[p.id].name}
              >
                <ProductMark product={p} size={36} round />
              </Link>
            ))}
          </div>
        </div>

        <div className="relative min-w-0 animate-rise [animation-delay:120ms]">
          <div className="mx-auto w-full max-w-[680px]">
            <DemoScreenshot
              src={demoScreenshots.planning}
              alt="Hosanna Planning demo"
              className="shadow-lift"
            />
            <DemoScreenshot
              src={demoScreenshots.chartMobile}
              alt="Hosanna Studio mobile demo"
              className="absolute -bottom-8 left-4 hidden w-36 sm:block lg:left-0"
              imageClassName="rounded-xl"
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
