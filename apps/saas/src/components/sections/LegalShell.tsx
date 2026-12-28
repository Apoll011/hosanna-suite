// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Mail, ShieldCheck } from "lucide-react";

import { links } from "@/config/links";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export type LegalTab = "privacy" | "terms" | "subprocessors";

export const CONTACT_EMAIL = links.contactEmail;

export function padNumber(value: number): string {
  return String(value).padStart(2, "0");
}

export function useActiveSection(ids: string[]): string | null {
  const [activeId, setActiveId] = useState<string | null>(ids[0] ?? null);

  useEffect(() => {
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .toSorted((a, b) => b.intersectionRatio - a.intersectionRatio);
        const target = visible[0]?.target;
        if (target instanceof HTMLElement) setActiveId(target.id);
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: [0, 0.1, 0.5] },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [ids]);

  return activeId;
}

function LegalTabs({ active }: { active: LegalTab }) {
  const t = useT();
  const tabs: { kind: LegalTab; to: string; label: string }[] = [
    { kind: "privacy", to: "/privacy", label: t.footer.privacy },
    { kind: "terms", to: "/terms", label: t.footer.terms },
    { kind: "subprocessors", to: "/subprocessors", label: t.footer.subprocessors },
  ];

  return (
    <nav aria-label={t.legal.related} className="mt-8 flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          aria-current={active === tab.kind ? "page" : undefined}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
            active === tab.kind
              ? "border-primary/30 bg-primary-tint text-primary-dark"
              : "border-border bg-background/70 text-muted-foreground hover:border-primary/30 hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function LegalHero({
  eyebrow,
  title,
  subtitle,
  meta,
  active,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  meta: string[];
  active: LegalTab;
}) {
  return (
    <header className="relative overflow-hidden border-b border-border">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,var(--primary-tint),transparent_58%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 top-1/2 hidden -translate-y-1/2 font-display text-[15rem] leading-none text-primary/[0.05] lg:block"
      >
        §
      </div>
      <div className="relative mx-auto max-w-7xl px-5 pb-12 pt-16 sm:px-8 md:pb-14 md:pt-20">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-tint px-3 py-1 font-semibold uppercase tracking-[0.14em] text-primary-dark">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {eyebrow}
          </span>
          {meta.map((item) => (
            <span key={item} className="text-muted-foreground">
              {item}
            </span>
          ))}
        </div>
        <h1 className="mt-6 max-w-4xl font-display text-4xl leading-[1.03] tracking-tight text-foreground sm:text-5xl md:text-6xl">
          {title}
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
          {subtitle}
        </p>
        <LegalTabs active={active} />
      </div>
    </header>
  );
}

export function LegalContactCard() {
  const t = useT();

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary">
        <Mail className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="mt-4 font-display text-base font-semibold text-foreground">
        {t.legal.contactTitle}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t.legal.contactBody}</p>
      <a
        href={`mailto:${CONTACT_EMAIL}`}
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-dark"
      >
        {t.legal.contactCta}
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </div>
  );
}
