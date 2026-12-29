// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, CalendarCheck, Check, Code2 } from "lucide-react";
import { useEffect, useState } from "react";

import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  type Pricing,
  checkoutUrl,
  defaultPricing,
  formatPrice,
  parsePricing,
  pricingEndpoint,
} from "@/config/pricing";
import { links } from "@/config/links";
import { products } from "@/data/products";
import { useLang, useT } from "@/i18n";
import { cn } from "@/lib/utils";

import { PricingMotion } from "./PricingMotion";
import "./PricingMotion.css";
import { Container, ExternalLink, Heading, buttonStyles } from "./Section";

const intlLocale = { pt: "pt-PT", en: "en-IE", es: "es-ES" } as const;

export function PricingPage() {
  const t = useT();
  const lang = useLang();
  const [annual, setAnnual] = useState(true);
  const [pricing, setPricing] = useState<Pricing>(defaultPricing);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(pricingEndpoint, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: unknown) => {
        const parsed = parsePricing(data);
        if (parsed) setPricing(parsed);
      })
      .catch(() => {
        /* keep the published defaults */
      });
    return () => ctrl.abort();
  }, []);

  const price = formatPrice(
    annual ? pricing.annualCents : pricing.monthlyCents,
    pricing.currency,
    intlLocale[lang],
  );
  const currencyParts = new Intl.NumberFormat(intlLocale[lang], {
    style: "currency",
    currency: pricing.currency,
    maximumFractionDigits: pricing[annual ? "annualCents" : "monthlyCents"] % 100 === 0 ? 0 : 2,
  }).formatToParts((annual ? pricing.annualCents : pricing.monthlyCents) / 100);
  const firstInteger = currencyParts.findIndex((part) => part.type === "integer");
  const lastInteger = currencyParts.findLastIndex((part) => part.type === "integer");
  const currencyPrefix = currencyParts
    .slice(0, firstInteger)
    .map((part) => part.value)
    .join("");
  const currencySuffix = currencyParts
    .slice(lastInteger + 1)
    .map((part) => part.value)
    .join("");
  const annualSavings =
    pricing.monthlyCents > 0
      ? Math.max(0, (1 - pricing.annualCents / (pricing.monthlyCents * 12)) * 100)
      : 0;
  const annualSavingsLabel = new Intl.NumberFormat(intlLocale[lang], {
    maximumFractionDigits: 1,
  }).format(annualSavings);

  return (
    <>
      <section className="surface-night overflow-hidden py-16 lg:py-24">
        <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          <div>
            <Heading
              level={1}
              invert
              eyebrow={t.pricing.eyebrow}
              title={t.pricing.title}
              body={t.pricing.body}
            />
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {t.pricing.features.map((f) => (
                <li key={f} className="flex gap-2.5 text-sm text-navy-foreground">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-bright" />
                  {f}
                </li>
              ))}
            </ul>
          </div>

          <div className="panel-night rounded-2xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-display text-2xl">{t.pricing.planName}</p>
              <PricingMotion
                annual={annual}
                onChangeAnnual={setAnnual}
                price={(annual ? pricing.annualCents : pricing.monthlyCents) / 100}
                formattedPrice={price}
                currencyPrefix={currencyPrefix}
                currencySuffix={currencySuffix}
                unit={annual ? t.pricing.perYear : t.pricing.perMonth}
                monthlyLabel={t.pricing.monthly}
                annualLabel={t.pricing.annual}
                savingsLabel={
                  annualSavings > 0 ? t.pricing.save.replace("{percent}", annualSavingsLabel) : ""
                }
                billingNote={annual ? t.pricing.annualBilledNote : t.pricing.monthlyBilledNote}
                billingLabel={t.pricing.eyebrow}
              />
            </div>
            <p className="mt-2 text-sm text-navy-muted">{t.pricing.planDesc}</p>
            <p className="mt-3 text-sm text-navy-muted">{t.pricing.perChurch}</p>
            <div className="mt-6 flex items-start gap-3 border-t border-navy-line pt-5">
              <CalendarCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-primary-bright"
                aria-hidden="true"
              />
              <p className="text-sm">
                <span className="font-semibold">{t.pricing.trial}.</span>{" "}
                <span className="text-navy-muted">{t.pricing.trialNote}</span>
              </p>
            </div>
            <ExternalLink
              href={checkoutUrl(annual)}
              className={cn(buttonStyles.primary, "mt-6 w-full")}
            >
              {t.pricing.cta}
              <ArrowRight className="h-4 w-4" />
            </ExternalLink>
            <p className="mt-3 text-center text-xs text-navy-muted">{t.pricing.taxNote}</p>
          </div>
        </Container>
      </section>

      <section className="border-b border-border bg-background py-16 lg:py-24">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
            <div>
              <h2 className="font-display text-3xl font-medium text-foreground sm:text-4xl">
                {t.about.openSourceTitle}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                {t.about.openSourceBody}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ExternalLink href={links.githubSuite} className={buttonStyles.secondary}>
                  {t.about.openSourceSuiteCta}
                  <ArrowUpRight className="h-4 w-4" />
                </ExternalLink>
                <ExternalLink href={links.githubApp} className={buttonStyles.link}>
                  {t.about.openSourceAppCta}
                  <ArrowUpRight className="h-4 w-4" />
                </ExternalLink>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 border-b border-border bg-secondary/40 px-5 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <span>{t.nav.pricing}</span>
                <span className="w-24 text-center text-primary-dark">{t.pricing.planName}</span>
                <span className="w-24 text-center">{t.about.openSourceLicense}</span>
              </div>
              <div className="divide-y divide-border">
                {t.pricing.features.map((f) => (
                  <div
                    key={f}
                    className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 px-5 py-3.5 text-sm"
                  >
                    <span className="text-foreground">{f}</span>
                    <span className="flex w-24 justify-center">
                      <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                    </span>
                    <span className="flex w-24 justify-center text-muted-foreground">
                      <Code2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-16 border-t border-border pt-12">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="font-display text-2xl font-medium text-foreground">
                {t.home.exploreTitle}
              </h2>
              <p className="text-sm text-muted-foreground">{t.common.soonNote}</p>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <Link
                  key={p.id}
                  to="/products/$productId"
                  params={{ productId: p.id }}
                  className={cn(
                    "group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40",
                    p.status === "soon" && "opacity-75 hover:opacity-100",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ProductMark product={p} size={36} />
                    <div className="min-w-0">
                      <p className="font-ui text-sm font-semibold text-foreground group-hover:text-primary-dark">
                        {t.products[p.id].name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {t.products[p.id].tagline}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={p.status} />
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section className="bg-card py-16 lg:py-20">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
          <div className="flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-display text-3xl text-foreground">{t.pricing.faqTitle}</h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                {t.home.faqBody}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background p-5">
              <p className="font-ui text-sm font-semibold text-foreground">{t.contact.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.contact.responseBody}</p>
              <div className="mt-4 flex flex-wrap gap-4">
                <Link to="/contact" className={buttonStyles.link}>
                  {t.nav.contact}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <ExternalLink href={links.musicDemo} className={buttonStyles.link}>
                  {t.common.tryDemo}
                </ExternalLink>
              </div>
            </div>
          </div>
          <Accordion type="single" collapsible className="w-full border-t border-border">
            {t.pricing.faq.map((f, index) => (
              <AccordionItem key={f.q} value={`pricing-faq-${index}`} className="border-border">
                <AccordionTrigger className="py-4 text-left font-ui text-base font-semibold text-foreground hover:no-underline">
                  {f.q}
                </AccordionTrigger>
                <AccordionContent className="pb-4 leading-relaxed text-muted-foreground">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Container>
      </section>
    </>
  );
}
