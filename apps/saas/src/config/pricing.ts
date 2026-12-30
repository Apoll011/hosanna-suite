// SPDX-License-Identifier: AGPL-3.0-only
import { links } from "./links";

/** Public plan amounts published by Hosanna Account; the defaults are shown until it answers. */
export const pricingEndpoint = `${links.account}/api/billing/pricing`;
export const defaultPricing = { currency: "EUR", monthlyCents: 1200, annualCents: 12000 } as const;
export const trialDays = 14;

export type Pricing = { currency: string; monthlyCents: number; annualCents: number };

function cents(v: unknown): number | null {
  return typeof v === "object" &&
    v !== null &&
    "amountCents" in v &&
    typeof v.amountCents === "number"
    ? v.amountCents
    : null;
}

export function parsePricing(data: unknown): Pricing | null {
  if (typeof data !== "object" || data === null) return null;
  const monthly = "monthly" in data ? data.monthly : null;
  const annual = "annual" in data ? data.annual : null;
  const m = cents(monthly);
  const a = cents(annual);
  if (m === null || a === null) return null;
  const currency =
    "currency" in data && typeof data.currency === "string"
      ? data.currency.toUpperCase()
      : defaultPricing.currency;
  return { currency, monthlyCents: m, annualCents: a };
}

export function formatPrice(cents: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function checkoutUrl(annual: boolean): string {
  return `${links.getStarted}?plan=base&payment=${annual ? "yearly" : "monthly"}`;
}
