// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";

import { checkoutUrl, defaultPricing, parsePricing, trialDays } from "@/config/pricing";

describe("pricing", () => {
  it("defaults to €12 a month and €120 a year", () => {
    expect(defaultPricing).toMatchObject({
      currency: "EUR",
      monthlyCents: 1200,
      annualCents: 12000,
    });
  });
  it("offers a 14-day trial", () => {
    expect(trialDays).toBe(14);
  });
  it("reads amounts published by Hosanna Account", () => {
    expect(
      parsePricing({
        currency: "eur",
        monthly: { amountCents: 1500 },
        annual: { amountCents: 15000 },
      }),
    ).toEqual({ currency: "EUR", monthlyCents: 1500, annualCents: 15000 });
  });
  it("ignores a malformed answer", () => {
    expect(parsePricing({ monthly: {} })).toBeNull();
  });
  it("sends yearly sign-ups to the yearly checkout", () => {
    expect(checkoutUrl(true)).toBe("https://auth.hosanna.live/new?plan=base&payment=yearly");
  });
});
