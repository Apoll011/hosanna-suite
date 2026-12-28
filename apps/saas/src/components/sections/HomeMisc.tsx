// SPDX-License-Identifier: AGPL-3.0-only
import { ArrowRight, ArrowUpRight, KeyRound, Mail, ShieldCheck, Users } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { links } from "@/config/links";
import { useT } from "@/i18n";

import { Container, ExternalLink, Heading, buttonStyles } from "./Section";

export function Problem() {
  const t = useT();
  return (
    <section className="py-20 lg:py-28">
      <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Heading
          eyebrow={t.home.problemEyebrow}
          title={t.home.problemTitle}
          body={t.home.problemBody}
          className="reveal"
        />
        <div className="grid gap-px overflow-hidden rounded-xl bg-border ring-1 ring-border sm:grid-cols-2">
          {t.home.problems.map((p, i) => (
            <div key={p.t} className="reveal bg-card p-6">
              <p className="font-chord text-xs text-muted-foreground">0{i + 1}</p>
              <p className="mt-3 font-ui text-base font-semibold text-foreground">{p.t}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.b}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

const foundationIcons = [KeyRound, Users, ShieldCheck, Mail];

export function Foundation() {
  const t = useT();
  return (
    <section className="border-y border-border bg-card py-20 lg:py-28">
      <Container>
        <Heading
          eyebrow={t.home.foundationEyebrow}
          title={t.home.foundationTitle}
          body={t.home.foundationBody}
          className="reveal [&_p:first-child]:text-[var(--app-account)]"
        />
        <div className="mt-12 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {t.home.foundationItems.map((f, i) => {
            const Icon = foundationIcons[i] ?? KeyRound;
            return (
              <div key={f.t} className="reveal grid grid-cols-[auto_minmax(0,1fr)] gap-4">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-card text-[var(--app-account)] ring-1 ring-border">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-ui font-semibold text-foreground">{f.t}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{f.b}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

export function HomeFaq() {
  const t = useT();
  return (
    <section className="border-y border-border bg-card py-20 lg:py-24">
      <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
        <div>
          <h2 className="font-display text-3xl text-foreground sm:text-4xl">{t.home.faqTitle}</h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">{t.home.faqBody}</p>
        </div>
        <Accordion type="single" collapsible className="w-full">
          {t.pricing.faq.map((item, index) => (
            <AccordionItem key={item.q} value={`home-faq-${index}`} className="border-border">
              <AccordionTrigger className="py-5 text-left text-base font-semibold text-foreground hover:no-underline">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="pb-5 leading-relaxed text-muted-foreground">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Container>
    </section>
  );
}

export function SupportTheMission() {
  const t = useT();
  return (
    <section className="bg-[var(--app-music-tint)] py-16 sm:py-20">
      <Container className="grid gap-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl font-medium text-balance text-foreground sm:text-4xl">
            {t.home.supportTitle}
          </h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
            {t.home.supportBody}
          </p>
        </div>
        <ExternalLink href={links.goFundMe} className={buttonStyles.primary}>
          {t.home.supportCta}
          <ArrowUpRight className="h-4 w-4" />
        </ExternalLink>
      </Container>
    </section>
  );
}

export function FinalCta() {
  const t = useT();
  return (
    <section className="surface-night overflow-hidden py-24 lg:py-32">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-[radial-gradient(50%_80%_at_50%_100%,var(--navy-glow),transparent)] opacity-45"
      />
      <Container className="relative text-center">
        <h2 className="mx-auto max-w-3xl font-display text-4xl leading-tight font-medium text-balance sm:text-5xl">
          {t.home.ctaTitle}
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-navy-muted">{t.home.ctaBody}</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <ExternalLink href={links.getStarted} className={buttonStyles.primary}>
            {t.nav.getStarted}
            <ArrowRight className="h-4 w-4" />
          </ExternalLink>
          <ExternalLink href={links.musicDemo} className={buttonStyles.ghostInvert}>
            {t.home.ctaMusicDemo}
            <ArrowUpRight className="h-4 w-4" />
          </ExternalLink>
          <ExternalLink href={links.planningDemo} className={buttonStyles.ghostInvert}>
            {t.home.ctaPlanningDemo}
            <ArrowUpRight className="h-4 w-4" />
          </ExternalLink>
        </div>
      </Container>
    </section>
  );
}
