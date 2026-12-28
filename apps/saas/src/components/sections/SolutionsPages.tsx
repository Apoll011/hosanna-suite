// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import type { ReactNode } from "react";

import { ProductMark, StatusBadge } from "@/components/products/ProductMark";
import { DemoScreenshot, demoScreenshots } from "@/components/previews/DemoScreenshot";
import { FinanceConcept, SuiteArchitecture } from "@/components/previews/SuitePreviews";
import { links } from "@/config/links";
import { getProduct, roleApps, roleIds, type RoleId } from "@/data/products";
import { useT } from "@/i18n";

import { Container, Eyebrow, ExternalLink, Heading, buttonStyles } from "./Section";

/** Where each solution sends visitors first; only real, configured destinations. */
const roleCta: Record<RoleId, { href: string; kind: "demo" | "app" } | { product: "finance" }> = {
  worship: { href: links.musicDemo, kind: "demo" },
  leadership: { href: links.planningDemo, kind: "demo" },
  administrators: { href: links.account, kind: "app" },
  presentation: { href: links.planningDemo, kind: "demo" },
  finance: { product: "finance" },
};

function RoleVisual({ role }: { role: RoleId }) {
  const t = useT();
  if (role === "worship")
    return (
      <DemoScreenshot
        src={demoScreenshots.studioEditor}
        alt="Hosanna Studio ChordPro editor and chart preview"
      />
    );
  if (role === "leadership")
    return (
      <DemoScreenshot
        src={demoScreenshots.planningService}
        alt="Hosanna Planning service order and assigned team"
      />
    );
  if (role === "administrators") return <SuiteArchitecture />;
  if (role === "presentation")
    return (
      <DemoScreenshot
        src={demoScreenshots.planningService}
        alt="Hosanna Planning service order used by the presentation team"
      />
    );
  return <FinanceConcept label={t.common.concept} />;
}

function AppChips({ role, invert }: { role: RoleId; invert?: boolean }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-2">
      {roleApps[role].map((id) => {
        const p = getProduct(id);
        if (!p) return null;
        return (
          <Link
            key={id}
            to="/products/$productId"
            params={{ productId: id }}
            className={`flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-xs font-medium ring-1 ${invert ? "text-navy-foreground ring-navy-line hover:bg-navy-foreground/5" : "bg-card text-foreground ring-border hover:bg-accent"}`}
          >
            <ProductMark product={p} size={24} round />
            {t.products[id].name}
            {p.status === "soon" ? <StatusBadge status="soon" className="text-[10px]" /> : null}
          </Link>
        );
      })}
    </div>
  );
}

export function SolutionsIndex() {
  const t = useT();
  const s = t.solutions;
  return (
    <>
      <Container className="pt-16 pb-14 lg:pt-24">
        <Eyebrow>{s.eyebrow}</Eyebrow>
        <h1 className="mt-4 max-w-4xl font-display text-4xl leading-[1.05] font-medium tracking-tight text-balance text-foreground sm:text-6xl">
          {s.title}
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">{s.body}</p>
      </Container>

      <Container className="pb-20">
        <h2 className="mb-4 font-display text-2xl text-foreground">{s.exploreTitle}</h2>
        <div className="divide-y divide-border border-y border-border">
          {roleIds.map((r, i) => {
            const c = s.roles[r];
            return (
              <Link
                key={r}
                to="/solutions/$role"
                params={{ role: r }}
                className="group grid gap-5 py-9 md:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.3fr)_auto] md:items-start"
              >
                <span className="font-mono text-sm text-muted-foreground">0{i + 1}</span>
                <div className="min-w-0">
                  <p className="font-display text-2xl text-foreground group-hover:text-primary-dark">
                    {c.title}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{c.headline}</p>
                  <div className="mt-4">
                    <AppChipsStatic role={r} />
                  </div>
                </div>
                <ul className="grid gap-x-6 gap-y-2 text-sm leading-relaxed text-foreground sm:grid-cols-2">
                  {c.points.map((p) => (
                    <li key={p} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {p}
                    </li>
                  ))}
                </ul>
                <span className={`${buttonStyles.link} md:pt-1`}>
                  {s.seeHow}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </Container>

      <section className="surface-night overflow-hidden py-20 lg:py-24">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center">
            <div>
              <h2 className="font-display text-3xl font-medium text-balance text-navy-foreground sm:text-4xl">
                {s.flowTitle}
              </h2>
              <p className="mt-4 max-w-xl leading-relaxed text-navy-muted">{s.flowBody}</p>
            </div>
            <div className="rounded-2xl bg-navy-deep/60 p-5 ring-1 ring-navy-line sm:p-7">
              <div className="mx-auto max-w-sm rounded-xl bg-navy-foreground/10 p-4">
                <div className="flex items-center gap-3">
                  <ProductMark product={getProduct("account")!} size={40} />
                  <div>
                    <p className="font-ui font-semibold text-navy-foreground">{s.flow[0]?.t}</p>
                    <p className="mt-1 text-sm leading-relaxed text-navy-muted">{s.flow[0]?.b}</p>
                  </div>
                </div>
              </div>
              <div className="mx-auto h-7 w-px bg-navy-line" />
              <div className="grid gap-3 sm:grid-cols-2">
                {(["music", "planning"] as const).map((id, i) => {
                  const product = getProduct(id);
                  const item = s.flow[i + 1];
                  if (!product || !item) return null;
                  return (
                    <div key={id} className="rounded-xl bg-navy-foreground/10 p-4">
                      <div className="flex items-center gap-2">
                        <ProductMark product={product} size={32} />
                        <p className="font-ui font-semibold text-navy-foreground">{item.t}</p>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-navy-muted">{item.b}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="mt-10 border-t border-navy-line pt-7">
            <div className="grid gap-5 sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] sm:items-center">
              <div>
                <h3 className="font-display text-xl text-navy-foreground">{s.futureTitle}</h3>
                <p className="mt-1 text-sm leading-relaxed text-navy-muted">{s.futureBody}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(["presenter", "community", "finance"] as const).map((id) => {
                  const product = getProduct(id);
                  return product ? (
                    <span
                      key={id}
                      className="inline-flex items-center gap-2 rounded-full bg-navy-foreground/5 py-1 pr-3 pl-1 ring-1 ring-navy-line"
                    >
                      <ProductMark product={product} size={24} round />
                      <span className="text-sm text-navy-foreground">{t.products[id].name}</span>
                      <StatusBadge status="soon" />
                    </span>
                  ) : null;
                })}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-20">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <Heading title={s.startTitle} body={s.startBody} />
          <div className="flex flex-wrap gap-3">
            <ExternalLink href={links.getStarted} className={buttonStyles.primary}>
              {t.nav.getStarted}
              <ArrowRight className="h-4 w-4" />
            </ExternalLink>
            <ExternalLink href={links.musicDemo} className={buttonStyles.secondary}>
              {t.home.ctaMusicDemo}
              <ArrowUpRight className="h-4 w-4" />
            </ExternalLink>
            <ExternalLink href={links.planningDemo} className={buttonStyles.secondary}>
              {t.home.ctaPlanningDemo}
              <ArrowUpRight className="h-4 w-4" />
            </ExternalLink>
          </div>
        </div>
      </Container>
    </>
  );
}

/** Non-interactive app list, used inside a link where nested links are not allowed. */
function AppChipsStatic({ role }: { role: RoleId }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-2">
      {roleApps[role].map((id) => {
        const p = getProduct(id);
        return p ? (
          <span
            key={id}
            className="flex items-center gap-1.5 rounded-full bg-card py-0.5 pr-2.5 pl-0.5 text-xs text-muted-foreground ring-1 ring-border"
          >
            <ProductMark product={p} size={24} round />
            {t.products[id].name}
            {p.status === "soon" ? ` · ${t.status.soon}` : ""}
          </span>
        ) : null;
      })}
    </div>
  );
}

function RoleCta({ role, children }: { role: RoleId; children?: ReactNode }) {
  const t = useT();
  const c = roleCta[role];
  if ("product" in c)
    return (
      <Link
        to="/products/$productId"
        params={{ productId: c.product }}
        className={buttonStyles.secondary}
      >
        {t.common.learnMore}
        {children}
      </Link>
    );
  return (
    <ExternalLink href={c.href} className={buttonStyles.primary}>
      {c.kind === "demo" ? t.common.tryDemo : t.common.openApp}
      <ArrowUpRight className="h-4 w-4" />
    </ExternalLink>
  );
}

export function RolePage({ role }: { role: RoleId }) {
  const t = useT();
  const c = t.solutions.roles[role];
  return (
    <>
      <Container className="grid gap-14 pt-14 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:pt-20">
        <div className="min-w-0">
          <Link
            to="/solutions"
            className="text-xs font-semibold tracking-[0.16em] text-primary uppercase hover:text-primary-dark"
          >
            {t.solutions.eyebrow} · {c.title}
          </Link>
          <h1 className="mt-4 font-display text-4xl leading-[1.05] font-medium tracking-tight text-balance text-foreground sm:text-5xl lg:text-[3.6rem]">
            {c.headline}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">{c.body}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <RoleCta role={role} />
            <ExternalLink href={links.getStarted} className={buttonStyles.secondary}>
              {t.nav.getStarted}
            </ExternalLink>
          </div>
          <div className="mt-8">
            <AppChips role={role} />
          </div>
        </div>
        <div className="min-w-0">
          <RoleVisual role={role} />
        </div>
      </Container>

      {role === "worship" ? (
        <WorshipDeep />
      ) : (
        <section className="border-y border-border bg-card py-20 lg:py-24">
          <Container>
            <h2 className="font-display text-3xl text-foreground">{t.solutions.workflowLabel}</h2>
            <ol className="mt-8 grid gap-x-12 gap-y-10 md:grid-cols-2">
              {c.steps.map((st, i) => (
                <li key={st.t} className="grid grid-cols-[auto_minmax(0,1fr)] gap-5">
                  <span className="font-display text-4xl leading-none text-primary/70">
                    {i + 1}
                  </span>
                  <div className="min-w-0 border-t border-border pt-4">
                    <h2 className="font-display text-2xl text-foreground">{st.t}</h2>
                    <p className="mt-2 leading-relaxed text-muted-foreground">{st.b}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Container>
        </section>
      )}

      <section className="py-16 sm:py-20">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
          <div>
            <h2 className="font-display text-2xl text-foreground">{t.solutions.capsLabel}</h2>
            {role !== "worship" ? (
              <ul className="mt-5 grid gap-2 text-foreground">
                {c.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {p}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <dl className="divide-y divide-border">
            {c.caps.map((cap) => (
              <div
                key={cap.t}
                className="grid gap-1 py-5 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:gap-6"
              >
                <dt className="font-ui font-semibold text-foreground">{cap.t}</dt>
                <dd className="text-muted-foreground">{cap.b}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <section className="surface-night overflow-hidden py-20">
        <Container className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <h2 className="font-display text-3xl font-medium text-balance sm:text-4xl">
              {c.ctaTitle}
            </h2>
            <p className="mt-3 text-sm text-navy-muted">{t.solutions.relevant}</p>
            <div className="mt-3">
              <AppChips role={role} invert />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <RoleCta role={role} />
            <ExternalLink href={links.getStarted} className={buttonStyles.ghostInvert}>
              {t.nav.getStarted}
              <ArrowRight className="h-4 w-4" />
            </ExternalLink>
          </div>
        </Container>
      </section>
    </>
  );
}

function WorshipDeep() {
  const t = useT();
  const visuals = [
    <DemoScreenshot
      key="e"
      src={demoScreenshots.studioEditor}
      alt="Hosanna Studio ChordPro editor and chart preview"
    />,
    <DemoScreenshot
      key="p"
      src={demoScreenshots.planningService}
      alt="Hosanna Planning service order with linked songs"
    />,
    <DemoScreenshot
      key="m"
      src={demoScreenshots.chartMobile}
      alt="Hosanna Studio mobile chart with personal transposition"
      className="mx-auto max-w-sm"
    />,
  ];
  return (
    <div className="py-20 lg:py-24">
      {t.solutions.worshipDeep.map((item, i) => (
        <Container
          key={item.t}
          className={`grid items-center gap-10 py-10 lg:grid-cols-2 lg:gap-16 ${i > 0 ? "border-t border-border" : ""}`}
        >
          <div className={`min-w-0 ${i % 2 === 1 ? "lg:order-2" : ""}`}>
            <h2 className="font-display text-3xl font-medium text-balance text-foreground sm:text-4xl">
              {item.t}
            </h2>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted-foreground">{item.b}</p>
          </div>
          <div className="min-w-0">{visuals[i]}</div>
        </Container>
      ))}
    </div>
  );
}
