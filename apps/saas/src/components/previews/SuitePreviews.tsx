// SPDX-License-Identifier: AGPL-3.0-only
import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import { getProduct, products } from "@/data/products";
import { useT } from "@/i18n";

import { BrowserFrame } from "./Frame";

export function SuiteArchitecture() {
  const t = useT();
  const account = getProduct("account");
  const available = products.filter(
    (product) => product.status === "live" && product.id !== "account",
  );
  const planned = products.filter((product) => product.status === "soon");

  return (
    <figure
      aria-label={t.products.account.name}
      className="rounded-2xl bg-card p-5 ring-1 ring-border sm:p-8"
    >
      {account ? (
        <div className="mx-auto max-w-sm rounded-xl bg-[var(--app-account-tint)] p-4 text-center">
          <ProductMark product={account} size={44} className="mx-auto" />
          <p className="mt-2 font-ui font-semibold text-foreground">{t.products.account.name}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t.products.account.summary}
          </p>
        </div>
      ) : null}
      <div aria-hidden="true" className="mx-auto h-8 w-px bg-border" />
      <div className="grid gap-3 sm:grid-cols-2">
        {available.map((product) => (
          <div
            key={product.id}
            className="flex items-start gap-3 rounded-xl bg-background p-4 ring-1 ring-border"
          >
            <ProductMark product={product} size={36} />
            <div className="min-w-0">
              <p className="font-ui font-semibold text-foreground">{t.products[product.id].name}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t.products[product.id].summary}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 border-t border-border pt-4">
        <p className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {t.status.soon}
        </p>
        <div className="flex flex-wrap gap-2">
          {planned.map((product) => (
            <span
              key={product.id}
              className="inline-flex items-center gap-2 rounded-full bg-background py-1 pr-3 pl-1 ring-1 ring-border"
            >
              <ProductMark product={product} size={24} round />
              <span className="text-sm font-medium text-foreground">
                {t.products[product.id].name}
              </span>
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}

export function PresenterConcept({ label }: { label?: string | undefined }) {
  const t = useT();
  const product = getProduct("presenter");
  if (!product) return null;

  return (
    <BrowserFrame title="Hosanna Presenter" label={label}>
      <div className="grid min-h-[300px] gap-5 bg-navy p-5 text-navy-foreground sm:p-7">
        <div className="flex items-center gap-3">
          <ProductMark product={product} size={40} />
          <div>
            <p className="font-display text-xl">{t.products.presenter.name}</p>
            <StatusBadge status="planned" className="mt-1" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {t.products.presenter.capabilities.slice(0, 4).map((item) => (
            <div key={item.t} className="rounded-lg bg-navy-soft p-3">
              <p className="text-sm font-semibold">{item.t}</p>
              <p className="mt-1 text-xs leading-relaxed text-navy-muted">{item.b}</p>
            </div>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}

export function CommunityConcept({ label }: { label?: string | undefined }) {
  const t = useT();
  const product = getProduct("community");
  if (!product) return null;

  return (
    <BrowserFrame title="Hosanna Community" label={label}>
      <div className="grid min-h-[300px] gap-5 p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <ProductMark product={product} size={40} />
          <div>
            <p className="font-display text-xl text-foreground">{t.products.community.name}</p>
            <StatusBadge status="planned" className="mt-1" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {t.products.community.capabilities.map((item) => (
            <div key={item.t} className="rounded-lg bg-[var(--app-community-tint)] p-3">
              <p className="text-sm font-semibold text-foreground">{item.t}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.b}</p>
            </div>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}

export function FinanceConcept({ label }: { label?: string | undefined }) {
  const t = useT();
  const product = getProduct("finance");
  if (!product) return null;

  return (
    <BrowserFrame title="Hosanna Finance" label={label}>
      <div className="grid min-h-[300px] gap-5 p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <ProductMark product={product} size={40} />
          <div>
            <p className="font-display text-xl text-foreground">{t.products.finance.name}</p>
            <StatusBadge status="planned" className="mt-1" />
          </div>
        </div>
        <div className="divide-y divide-border">
          {t.products.finance.capabilities.map((item) => (
            <div
              key={item.t}
              className="grid gap-1 py-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:gap-4"
            >
              <p className="text-sm font-semibold text-foreground">{item.t}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.b}</p>
            </div>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}
