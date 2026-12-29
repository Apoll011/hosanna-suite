// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check, Download, Info, ListMusic, Music2 } from "lucide-react";
import { useState } from "react";

import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import { ProductPreview } from "@/components/previews/byProduct";
import { DemoScreenshot, demoScreenshots } from "@/components/previews/DemoScreenshot";
import {
  Container,
  Eyebrow,
  ExternalLink,
  Heading,
  buttonStyles,
} from "@/components/sections/Section";
import { links } from "@/config/links";
import { type Product, getProduct } from "@/data/products";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export function ProductPage({ product }: { product: Product }) {
  const t = useT();
  const c = t.products[product.id];
  const live = product.status === "live";
  const label = live ? undefined : t.common.concept;
  // Each app gets its own hero arrangement: side-by-side for live tools, a wide stage for concepts.
  const wideHero = product.id === "planning" || !live;

  return (
    <>
      <section
        className="relative overflow-hidden border-b border-border/60"
        style={{ background: `linear-gradient(180deg, ${product.tint}, var(--background) 88%)` }}
      >
        <Container
          className={cn(
            "grid gap-12 pt-14 pb-16 lg:pt-20 lg:pb-24",
            !wideHero && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center",
          )}
        >
          <div className={cn("animate-rise", wideHero && "mx-auto max-w-3xl text-center")}>
            <div className={cn("flex flex-wrap items-center gap-3", wideHero && "justify-center")}>
              <ProductMark product={product} size={56} />
              <div className="text-left">
                <p className="font-ui text-lg font-semibold text-foreground">Hosanna {c.name}</p>
                <StatusBadge status={product.status} />
              </div>
            </div>
            <h1 className="mt-6 font-display text-4xl leading-[1.05] font-medium tracking-tight text-balance text-foreground sm:text-6xl">
              {c.heroTitle}
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{c.heroBody}</p>
            <div className={cn("mt-8 flex flex-wrap gap-3", wideHero && "justify-center")}>
              {product.homeUrl ? (
                <ExternalLink href={product.homeUrl} className={buttonStyles.primary}>
                  {t.common.openApp}
                  <ArrowUpRight className="h-4 w-4" />
                </ExternalLink>
              ) : (
                <ExternalLink href={links.getStarted} className={buttonStyles.primary}>
                  {t.common.soonCta}
                  <ArrowRight className="h-4 w-4" />
                </ExternalLink>
              )}
              {product.demoUrl ? (
                <ExternalLink href={product.demoUrl} className={buttonStyles.secondary}>
                  {t.common.tryDemo}
                </ExternalLink>
              ) : null}
            </div>
          </div>
          <div
            className={cn(
              "min-w-0 animate-rise [animation-delay:120ms]",
              wideHero && "mx-auto w-full max-w-4xl",
            )}
          >
            {product.id === "music" || product.id === "planning" ? (
              <DemoScreenshot
                src={product.id === "music" ? demoScreenshots.studio : demoScreenshots.planning}
                alt={`Hosanna ${c.name} demo`}
                className="shadow-lift"
              />
            ) : (
              <ProductPreview id={product.id} label={label} />
            )}
          </div>
        </Container>
      </section>

      {!live ? (
        <Container className="pt-8">
          <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" style={{ color: product.accent }} />
            {t.common.soonNote}
          </div>
        </Container>
      ) : null}

      <section className="py-20">
        <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div>
            <p
              className="text-xs font-semibold tracking-[0.16em] uppercase"
              style={{ color: product.accent }}
            >
              {c.tagline}
            </p>
            <h2 className="mt-3 font-display text-3xl font-medium text-foreground sm:text-4xl">
              {c.purposeTitle}
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{c.purpose}</p>
          </div>
          <div className="grid gap-px overflow-hidden rounded-xl bg-border ring-1 ring-border sm:grid-cols-2">
            {c.capabilities.map((cap) => (
              <div key={cap.t} className="min-h-32 bg-card p-5 sm:p-6">
                <span
                  className="block h-1 w-6 rounded-full"
                  style={{ background: product.accent }}
                />
                <p className="mt-4 font-ui text-base font-semibold text-foreground">{cap.t}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{cap.b}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {product.id === "music" || product.id === "planning" ? (
        <ProductSpotlight product={product} />
      ) : null}
      {product.id === "music" ? <MusicMigration /> : null}
      {product.id === "music" ? <ProductScreenshots product={product} /> : null}

      <section className="border-y border-border bg-card py-20">
        <Container>
          <Heading title={c.workflowTitle} />
          <ol className="mt-10 grid gap-4 md:grid-cols-4">
            {c.workflow.map((w, i) => (
              <li
                key={w}
                className="rounded-xl p-5 ring-1 ring-border"
                style={{ background: i === 0 ? product.tint : undefined }}
              >
                <span
                  className="font-chord text-xs font-semibold"
                  style={{ color: product.accent }}
                >
                  0{i + 1}
                </span>
                <p className="mt-2 text-sm leading-relaxed text-foreground">{w}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="py-20">
        <Container className="grid gap-10 lg:grid-cols-2">
          <div className="reveal">
            <Eyebrow>{t.common.worksWith}</Eyebrow>
            <p className="mt-3 text-lg text-muted-foreground">{c.relation}</p>
            <div className="mt-6 grid gap-3">
              {product.related.map((id) => {
                const r = getProduct(id);
                if (!r) return null;
                return (
                  <Link
                    key={id}
                    to="/products/$productId"
                    params={{ productId: id }}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-card p-3 ring-1 ring-border hover:shadow-soft"
                  >
                    <ProductMark product={r} size={40} />
                    <span className="min-w-0">
                      <span className="block font-ui font-semibold text-foreground">
                        {t.products[id].name}
                      </span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {t.products[id].tagline}
                      </span>
                    </span>
                    <StatusBadge status={r.status} />
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="reveal surface-night overflow-hidden rounded-xl p-8">
            <Eyebrow className="text-primary-bright">{t.common.availability}</Eyebrow>
            <div className="mt-4 flex items-center gap-3">
              <ProductMark product={product} size={44} />
              <StatusBadge status={product.status} />
            </div>
            <p className="mt-4 text-navy-muted">{live ? t.common.liveNote : t.common.soonNote}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {product.homeUrl ? (
                <ExternalLink href={product.homeUrl} className={buttonStyles.primary}>
                  {t.common.openApp}
                  <ArrowUpRight className="h-4 w-4" />
                </ExternalLink>
              ) : (
                <ExternalLink href={links.getStarted} className={buttonStyles.primary}>
                  {t.common.soonCta}
                </ExternalLink>
              )}
              <Link to="/" hash="apps" className={buttonStyles.ghostInvert}>
                {t.common.exploreApps}
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

function MusicMigration() {
  const t = useT();
  const migration = t.migration;
  const [selectedSource, setSelectedSource] = useState(migration.sources[0]?.name);
  const currentSource =
    migration.sources.find((source) => source.name === selectedSource) ?? migration.sources[0];

  if (!currentSource) return null;

  return (
    <section className="surface-night overflow-hidden py-16 text-navy-foreground sm:py-20">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-display text-3xl leading-tight font-medium text-balance sm:text-4xl lg:text-5xl">
            {migration.title}
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-navy-muted sm:text-lg">
            {migration.body}
          </p>
        </div>
        <div className="mt-10 grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div className="min-w-0">
            <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-primary-bright/80 uppercase">
              {migration.whereFrom}
            </p>
            <div role="radiogroup" aria-label={migration.whereFrom} className="grid gap-2">
              {migration.sources.map((source) => {
                const isSelected = source.name === selectedSource;
                const status =
                  source.status === "live" ? migration.availableLabel : migration.plannedLabel;
                return (
                  <button
                    key={source.name}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={`${source.name}, ${status}`}
                    onClick={() => setSelectedSource(source.name)}
                    className={cn(
                      "flex w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-bright",
                      isSelected
                        ? "border-primary/50 bg-card text-foreground shadow-soft"
                        : "border-navy-line bg-navy-soft/70 text-navy-foreground hover:border-primary-bright/50 hover:bg-navy-raised/70",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        isSelected ? "bg-primary" : "bg-navy-muted/45",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-ui text-sm font-semibold">{source.name}</span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            source.status === "live"
                              ? "bg-emerald-100 text-emerald-900"
                              : "bg-navy-line text-navy-muted",
                          )}
                        >
                          {status}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "mt-1 block text-xs leading-relaxed",
                          isSelected ? "text-muted-foreground" : "text-navy-muted",
                        )}
                      >
                        {source.detail}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-navy-muted">{migration.importNote}</p>
            <ExternalLink href={links.music} className={cn(buttonStyles.primary, "mt-6")}>
              {migration.cta}
              <ArrowUpRight className="h-4 w-4" />
            </ExternalLink>
          </div>
          <div
            className="relative mx-auto hidden w-full max-w-sm select-none lg:block"
            aria-hidden="true"
          >
            <div className="relative z-10 mx-auto w-72 max-w-full -rotate-2 rounded-2xl border border-white/15 bg-white px-4 py-3 text-foreground shadow-lift">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-music-tint)]">
                  <Music2 className="h-5 w-5 text-[var(--app-music)]" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-ui text-sm font-semibold">
                    {currentSource.name}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {currentSource.status === "live"
                      ? migration.availableLabel
                      : migration.plannedLabel}
                  </span>
                </span>
              </div>
            </div>
            <svg viewBox="0 0 320 72" className="relative z-0 -my-1 h-18 w-full" fill="none">
              <path
                d="M 128 2 C 128 40, 208 20, 208 66"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="3 7"
                className="text-primary-bright"
              />
              <circle cx="208" cy="66" r="4" fill="currentColor" className="text-primary-bright" />
            </svg>
            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-card text-foreground shadow-lift">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--app-music-tint)]">
                  <ListMusic className="h-4 w-4 text-[var(--app-music)]" />
                </span>
                <span className="font-ui text-sm font-semibold">Hosanna Music</span>
              </div>
              <div className="grid gap-2 p-3">
                {[0, 1, 2].map((row) => (
                  <div
                    key={row}
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2"
                  >
                    <Music2 className="h-4 w-4 shrink-0 text-[var(--app-music)]" />
                    <span className="h-2 w-28 rounded bg-muted" />
                    {row === 0 ? (
                      <span className="ml-auto rounded bg-[var(--app-music-tint)] px-1.5 py-0.5 font-chord text-[10px] text-[var(--app-music)]">
                        F#m
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -top-3 -right-2 z-10 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground shadow-soft">
              {migration.chordsAndSetlists}
              <Check className="ml-1 inline h-3.5 w-3.5 text-emerald-600" />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

function ProductSpotlight({ product }: { product: Product }) {
  const t = useT();
  const music = product.id === "music";
  const feature = t.products[product.id].capabilities[music ? 1 : 2];
  if (!feature) return null;

  return (
    <section className="py-16 sm:py-20">
      <Container className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="reveal">
          <Eyebrow>{t.products[product.id].name}</Eyebrow>
          <h2 className="mt-3 font-display text-3xl font-medium text-foreground sm:text-4xl">
            {feature.t}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{feature.b}</p>
        </div>
        <DemoScreenshot
          src={music ? demoScreenshots.studioEditor : demoScreenshots.planningService}
          alt={`${t.products[product.id].name}: ${feature.t}`}
          className="reveal shadow-lift"
        />
      </Container>
    </section>
  );
}

function ProductScreenshots({ product }: { product: Product }) {
  const t = useT();
  const name = t.products[product.id].name;
  const mobile = t.mobile;

  return (
    <section id="mobile-app" className="border-y border-border bg-card py-16 sm:py-20">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center">
          <div className="reveal">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--app-music-tint)] px-3 py-1 text-xs font-semibold text-[var(--app-music)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-music)]" />
              {mobile.androidLabel}
            </span>
            <h2 className="mt-4 font-display text-3xl font-medium text-balance text-foreground sm:text-4xl">
              {mobile.downloadTitle}
            </h2>
            <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
              {mobile.downloadBody}
            </p>
            <ul className="mt-6 grid gap-2 sm:grid-cols-2">
              {mobile.features.slice(0, 6).map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-music)]" />
                  {feature}
                </li>
              ))}
            </ul>
            <ExternalLink href={links.musicDownload} className={cn(buttonStyles.primary, "mt-7")}>
              <Download className="h-4 w-4" />
              {mobile.downloadCta}
            </ExternalLink>
            <p className="mt-3 max-w-lg text-xs leading-relaxed text-muted-foreground">
              {mobile.installNote}
            </p>
          </div>
          <div className="mx-auto w-full max-w-[16rem] sm:max-w-[19rem]">
            <DemoScreenshot
              src={demoScreenshots.songChartMobile}
              alt={`${name}: ${t.previews.songs}`}
              className="mx-auto w-full"
              imageClassName="rounded-t-xl"
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
