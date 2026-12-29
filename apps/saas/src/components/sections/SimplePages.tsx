// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Code2 } from "lucide-react";

import { DemoScreenshot, demoScreenshots } from "@/components/previews/DemoScreenshot";
import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import { links } from "@/config/links";
import { products } from "@/data/products";
import { useT } from "@/i18n";

import { Container, Eyebrow, ExternalLink, buttonStyles } from "./Section";

export { RolePage, SolutionsIndex } from "./SolutionsPages";

export function AboutPage() {
  const t = useT();
  const a = t.about;
  const account = products.find((p) => p.id === "account");
  const rest = products.filter((p) => p.id !== "account");
  return (
    <>
      <section className="border-b border-border bg-background py-16 lg:py-24">
        <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          <div>
            <Eyebrow>{a.eyebrow}</Eyebrow>
            <h1 className="mt-4 font-display text-4xl leading-[1.05] font-medium tracking-tight text-balance text-foreground sm:text-5xl lg:text-6xl">
              {a.title}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">{a.body}</p>
          </div>
          <DemoScreenshot
            src={demoScreenshots.studioEditor}
            alt="Hosanna Studio ChordPro editor"
            className="shadow-lift"
          />
        </Container>
      </section>

      <section className="bg-card py-20">
        <Container className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <h2 className="font-display text-3xl text-foreground">{a.problemTitle}</h2>
            <div className="mt-5 space-y-4 text-base leading-relaxed text-muted-foreground">
              {a.problem.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display text-3xl text-foreground">{a.approachTitle}</h2>
            <dl className="mt-5 divide-y divide-border border-y border-border">
              {a.approach.map((p) => (
                <div key={p.t} className="py-4">
                  <dt className="font-ui font-semibold text-foreground">{p.t}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.b}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      <section className="surface-night overflow-hidden py-16 sm:py-20">
        <Container className="max-w-4xl text-center">
          <p className="text-xs font-semibold tracking-[0.16em] text-primary-bright uppercase">
            {a.visionTitle}
          </p>
          <blockquote className="mx-auto mt-4 max-w-3xl font-display text-2xl leading-snug font-medium text-balance text-navy-foreground sm:text-4xl">
            “{a.visionQuote}”
          </blockquote>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-navy-muted">
            {a.visionBody}
          </p>
        </Container>
      </section>

      <section className="border-b border-border bg-background py-20">
        <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          <div className="space-y-10">
            <div>
              <h2 className="font-display text-3xl text-foreground">{a.designTitle}</h2>
              <div className="mt-4 space-y-4 text-base leading-relaxed text-muted-foreground">
                {a.design.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
            <div className="border-t border-border pt-8">
              <h2 className="font-display text-2xl text-foreground">{a.futureTitle}</h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">{a.future}</p>
            </div>
          </div>

          <div
            aria-label={a.suiteTitle}
            className="rounded-xl border border-border bg-card p-6 sm:p-8"
          >
            <p className="font-display text-2xl text-foreground">{a.suiteTitle}</p>
            <p className="mt-1 text-sm text-muted-foreground">{a.suiteBody}</p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {rest.map((p) => (
                <Link
                  key={p.id}
                  to="/products/$productId"
                  params={{ productId: p.id }}
                  className={`flex items-center gap-3 rounded-lg border border-border bg-background p-3 transition-shadow hover:shadow-soft ${p.status === "soon" ? "opacity-75" : ""}`}
                >
                  <ProductMark product={p} size={34} />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5 font-ui text-sm font-semibold text-foreground">
                      {t.products[p.id].name}
                      <StatusBadge status={p.status} className="text-[10px]" />
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t.products[p.id].tagline}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
            {account ? (
              <Link
                to="/products/$productId"
                params={{ productId: "account" }}
                className="mt-3 flex items-center gap-3 rounded-lg border border-border bg-[var(--app-account-tint)] p-3"
              >
                <ProductMark product={account} size={34} />
                <span className="min-w-0">
                  <span className="font-ui text-sm font-semibold text-foreground">
                    {t.products.account.name}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {t.products.account.tagline}
                  </span>
                </span>
              </Link>
            ) : null}
          </div>
        </Container>
      </section>

      <section className="bg-card py-16 sm:py-20">
        <Container className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--app-music)]">
              <Code2 className="h-4 w-4" />
              {a.openSourceLicense}
            </div>
            <h2 className="mt-3 font-display text-3xl font-medium text-foreground sm:text-4xl">
              {a.openSourceTitle}
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">{a.openSourceBody}</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <ExternalLink href={links.githubApp} className={buttonStyles.primary}>
              {a.openSourceAppCta}
              <ArrowUpRight className="h-4 w-4" />
            </ExternalLink>
            <ExternalLink href={links.githubSuite} className={buttonStyles.secondary}>
              {a.openSourceSuiteCta}
              <ArrowUpRight className="h-4 w-4" />
            </ExternalLink>
          </div>
        </Container>
      </section>

      <section className="surface-night overflow-hidden py-20">
        <Container className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <h2 className="font-display text-3xl font-medium text-balance sm:text-4xl">
              {a.ctaTitle}
            </h2>
            <p className="mt-3 max-w-xl text-navy-muted">{a.ctaBody}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ExternalLink href={links.getStarted} className={buttonStyles.primary}>
              {t.nav.getStarted}
              <ArrowRight className="h-4 w-4" />
            </ExternalLink>
            <Link
              to="/products/$productId"
              params={{ productId: "music" }}
              className={buttonStyles.ghostInvert}
            >
              {t.common.exploreApps}
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}
