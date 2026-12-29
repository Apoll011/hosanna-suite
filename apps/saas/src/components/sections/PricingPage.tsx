// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck, Check } from "lucide-react";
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

  const liveProducts = products.filter((p) => p.status === "live");
  const soonProducts = products.filter((p) => p.status === "soon");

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

      <section className="border-b border-border bg-background py-16 lg:py-20">
        <Container>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-primary uppercase">
                {t.nav.products}
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium text-foreground">
                {t.home.exploreTitle}
              </h2>
            </div>
            <p className="max-w-md text-sm text-muted-foreground">{t.pricing.planDesc}</p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {liveProducts.map((p) => (
              <Link
                key={p.id}
                to="/products/$productId"
                params={{ productId: p.id }}
                className="group flex flex-col rounded-xl border border-border bg-card p-6 transition-shadow hover:shadow-soft"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <ProductMark product={p} size={40} />
                    <span className="font-display text-xl font-medium text-foreground">
                      {t.products[p.id].name}
                    </span>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  {t.products[p.id].summary}
                </p>
                <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-primary-dark group-hover:text-primary">
                  {t.common.learnMore}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-8 flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <StatusBadge status="soon" />
              <p className="text-sm text-muted-foreground">{t.common.soonNote}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {soonProducts.map((p) => (
                <Link
                  key={p.id}
                  to="/products/$productId"
                  params={{ productId: p.id }}
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                >
                  <ProductMark product={p} size={20} round />
                  <span>{t.products[p.id].name}</span>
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
