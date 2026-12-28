// SPDX-License-Identifier: AGPL-3.0-only
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import {
  type Pricing,
  checkoutUrl,
  defaultPricing,
  formatPrice,
  parsePricing,
  pricingEndpoint,
} from "@/config/pricing";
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
      <section className="surface-night overflow-hidden py-20 lg:py-28">
        <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start">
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
            <div className="mt-6 flex items-start gap-3 rounded-lg bg-navy-deep/60 p-4 ring-1 ring-navy-line">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary-bright" />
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

      <Container className="py-20">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-2xl text-foreground">{t.nav.products}</h2>
            <div className="mt-4 divide-y divide-border rounded-xl bg-card ring-1 ring-border">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4"
                >
                  <ProductMark product={p} size={36} />
                  <span className="min-w-0">
                    <span className="block font-ui font-semibold text-foreground">
                      {t.products[p.id].name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t.products[p.id].tagline}
                    </span>
                  </span>
                  <StatusBadge status={p.status} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display text-2xl text-foreground">{t.pricing.faqTitle}</h2>
            <dl className="mt-4 grid gap-6">
              {t.pricing.faq.map((f) => (
                <div key={f.q}>
                  <dt className="font-ui font-semibold text-foreground">{f.q}</dt>
                  <dd className="mt-1 text-muted-foreground">{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Container>
    </>
  );
}
