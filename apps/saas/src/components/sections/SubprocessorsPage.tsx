// SPDX-License-Identifier: AGPL-3.0-only
import { ArrowUp, BarChart3, Cloud, Database, Globe2, Layers, MapPin } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  LegalContactCard,
  LegalHero,
  padNumber,
  useActiveSection,
} from "@/components/sections/LegalShell";
import { useLang, useT, type Locale } from "@/i18n";
import { cn } from "@/lib/utils";

type ProviderCopy = {
  category: string;
  purpose: string;
  data: string;
  region: string;
};

type SubprocessorProvider = {
  id: string;
  name: string;
  icon: LucideIcon;
  copy: Record<Locale, ProviderCopy>;
};

const subprocessors: SubprocessorProvider[] = [
  {
    id: "provider-vercel",
    name: "Vercel",
    icon: Cloud,
    copy: {
      en: {
        category: "Hosting and server functions",
        purpose: "Hosts the Hosanna Auth and API applications and their server functions",
        data: "Account, organization, authentication, request, and operational data handled by those applications",
        region: "cdg1 (eu-west-3), Paris, France",
      },
      pt: {
        category: "Alojamento e funções de servidor",
        purpose: "Aloja as aplicações Hosanna Auth e API e as respetivas funções de servidor",
        data: "Dados de conta, organização, autenticação, pedidos e operacionais tratados por essas aplicações",
        region: "cdg1 (eu-west-3), Paris, França",
      },
      es: {
        category: "Alojamiento y funciones de servidor",
        purpose: "Aloja las aplicaciones Hosanna Auth y API y sus funciones de servidor",
        data: "Datos de cuenta, organización, autenticación, solicitudes y operativos tratados por esas aplicaciones",
        region: "cdg1 (eu-west-3), París, Francia",
      },
    },
  },
  {
    id: "provider-supabase",
    name: "Supabase",
    icon: Database,
    copy: {
      en: {
        category: "Database and object storage",
        purpose: "Hosts the primary database and private object storage",
        data: "Account, organization, membership, library, service, agenda, and settings data; avatar and organization logo files",
        region: "eu-west-1, Ireland",
      },
      pt: {
        category: "Base de dados e armazenamento de objetos",
        purpose: "Aloja a base de dados principal e o armazenamento privado de objetos",
        data: "Dados de conta, organização, membros, biblioteca, cultos, agenda e definições; ficheiros de avatar e logótipo da organização",
        region: "eu-west-1, Irlanda",
      },
      es: {
        category: "Base de datos y almacenamiento de objetos",
        purpose: "Aloja la base de datos principal y el almacenamiento privado de objetos",
        data: "Datos de cuenta, organización, miembros, biblioteca, servicios, agenda y ajustes; archivos de avatar y logotipo de la organización",
        region: "eu-west-1, Irlanda",
      },
    },
  },
  {
    id: "provider-posthog",
    name: "PostHog",
    icon: BarChart3,
    copy: {
      en: {
        category: "Product analytics",
        purpose: "Product analytics for Studio and Auth",
        data: "User and organization identifiers and product usage events",
        region: "EU Cloud, Frankfurt, Germany",
      },
      pt: {
        category: "Análise de produto",
        purpose: "Análise de produto para o Studio e o Auth",
        data: "Identificadores de utilizadores e organizações e eventos de utilização do produto",
        region: "EU Cloud, Frankfurt, Alemanha",
      },
      es: {
        category: "Analítica de producto",
        purpose: "Analítica de producto para Studio y Auth",
        data: "Identificadores de usuarios y organizaciones y eventos de uso del producto",
        region: "EU Cloud, Fráncfort, Alemania",
      },
    },
  },
  {
    id: "provider-redis-cloud",
    name: "Redis Cloud",
    icon: Layers,
    copy: {
      en: {
        category: "Cache and rate limiting",
        purpose: "Authentication secondary storage, rate limits, and application caches",
        data: "Session state, rate-limit state, and cache entries",
        region: "eu-west-3, Paris, France",
      },
      pt: {
        category: "Cache e limites de taxa",
        purpose: "Armazenamento secundário de autenticação, limites de taxa e caches da aplicação",
        data: "Estado de sessão, estado de limites de taxa e entradas de cache",
        region: "eu-west-3, Paris, França",
      },
      es: {
        category: "Caché y límites de tasa",
        purpose:
          "Almacenamiento secundario de autenticación, límites de tasa y cachés de la aplicación",
        data: "Estado de sesión, estado de límites de tasa y entradas de caché",
        region: "eu-west-3, París, Francia",
      },
    },
  },
];

const PROVIDER_IDS = subprocessors.map((provider) => provider.id);

const pageCopy: Record<
  Locale,
  {
    title: string;
    intro: string;
    providers: string;
    providerCount: string;
    purpose: string;
    data: string;
    updated: string;
    regionNoteTitle: string;
    regionNote: string;
  }
> = {
  en: {
    title: "Subprocessors",
    intro: "Hosanna uses the following subprocessors to provide and operate Hosanna Cloud.",
    providers: "Providers",
    providerCount: "{count} subprocessors",
    purpose: "Purpose",
    data: "Personal data processed",
    updated: "November 24, 2026",
    regionNoteTitle: "About these regions",
    regionNote:
      "The regions above describe Hosanna's configured application, database, analytics, and Redis locations. They do not mean that every provider operation, support process, network delivery, or provider-side subprocessor is restricted to that location. The providers' data-processing terms govern their additional processing and any applicable international data transfers.",
  },
  pt: {
    title: "Subcontratantes",
    intro:
      "A Hosanna utiliza os seguintes subcontratantes para disponibilizar e operar a Hosanna Cloud.",
    providers: "Fornecedores",
    providerCount: "{count} subcontratantes",
    purpose: "Finalidade",
    data: "Dados pessoais tratados",
    updated: "24 de novembro de 2026",
    regionNoteTitle: "Sobre estas regiões",
    regionNote:
      "As regiões acima descrevem as localizações configuradas pela Hosanna para aplicações, base de dados, análise e Redis. Não significam que todas as operações dos fornecedores, processos de suporte, entregas de rede ou subcontratantes dos próprios fornecedores estejam limitados a essas localizações. Os termos de tratamento de dados dos fornecedores regem o tratamento adicional e qualquer transferência internacional de dados aplicável.",
  },
  es: {
    title: "Subencargados",
    intro: "Hosanna utiliza los siguientes subencargados para proporcionar y operar Hosanna Cloud.",
    providers: "Proveedores",
    providerCount: "{count} subencargados",
    purpose: "Finalidad",
    data: "Datos personales tratados",
    updated: "24 de noviembre de 2026",
    regionNoteTitle: "Sobre estas regiones",
    regionNote:
      "Las regiones anteriores describen las ubicaciones configuradas por Hosanna para aplicaciones, base de datos, analítica y Redis. No significan que todas las operaciones de los proveedores, procesos de soporte, entregas de red o subencargados de los propios proveedores estén limitados a esa ubicación. Las condiciones de tratamiento de datos de los proveedores rigen el tratamiento adicional y cualquier transferencia internacional de datos aplicable.",
  },
};

export function SubprocessorsPage() {
  const language = useLang();
  const t = useT();
  const copy = pageCopy[language];
  const activeId = useActiveSection(PROVIDER_IDS);

  return (
    <div id="top" className="text-foreground">
      <LegalHero
        eyebrow="Hosanna Cloud"
        title={copy.title}
        subtitle={copy.intro}
        meta={[
          `${t.legal.updated} · ${copy.updated}`,
          copy.providerCount.replace("{count}", String(subprocessors.length)),
        ]}
        active="subprocessors"
      />

      <div className="sticky top-16 z-20 border-b border-border bg-background/95 backdrop-blur-md lg:hidden">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3">
          {subprocessors.map((provider, index) => (
            <a
              key={provider.id}
              href={`#${provider.id}`}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                provider.id === activeId
                  ? "border-primary/30 bg-primary-tint text-primary-dark"
                  : "border-border bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="mr-1.5 font-mono text-[10px]">{padNumber(index + 1)}</span>
              {provider.name}
            </a>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 pb-24 pt-10 sm:px-8 md:pt-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-14">
          <div className="min-w-0 space-y-5">
            {subprocessors.map((provider, index) => {
              const Icon = provider.icon;
              const detail = provider.copy[language];
              return (
                <section
                  key={provider.id}
                  id={provider.id}
                  className="scroll-mt-32 rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-tint text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-primary-dark">
                          {padNumber(index + 1)} · {detail.category}
                        </p>
                        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">
                          <a
                            href={`#${provider.id}`}
                            className="group inline-flex items-baseline gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {provider.name}
                            <span
                              aria-hidden="true"
                              className="select-none text-base font-normal text-primary/0 transition-colors group-hover:text-primary/50"
                            >
                              #
                            </span>
                          </a>
                        </h2>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {detail.region}
                    </span>
                  </div>

                  <dl className="mt-6 grid gap-6 border-t border-border/70 pt-5 sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] font-bold uppercase tracking-widest text-primary-dark">
                        {copy.purpose}
                      </dt>
                      <dd className="mt-2 text-sm leading-7 text-muted-foreground">
                        {detail.purpose}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-bold uppercase tracking-widest text-primary-dark">
                        {copy.data}
                      </dt>
                      <dd className="mt-2 text-sm leading-7 text-muted-foreground">
                        {detail.data}
                      </dd>
                    </div>
                  </dl>
                </section>
              );
            })}
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-6">
              <nav aria-label={copy.providers}>
                <p className="text-[11px] font-bold uppercase tracking-widest text-primary-dark">
                  {copy.providers}
                </p>
                <ol className="mt-4 border-l border-border">
                  {subprocessors.map((provider, index) => {
                    const active = provider.id === activeId;
                    return (
                      <li key={provider.id}>
                        <a
                          href={`#${provider.id}`}
                          aria-current={active ? "location" : undefined}
                          className={cn(
                            "-ml-px block border-l-2 py-2 pl-4 text-sm transition-colors",
                            active
                              ? "border-primary font-semibold text-primary-dark"
                              : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                          )}
                        >
                          <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                            {padNumber(index + 1)}
                          </span>
                          {provider.name}
                          <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                            {provider.copy[language].category}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ol>
              </nav>

              <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary">
                  <Globe2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-4 font-display text-base font-semibold text-foreground">
                  {copy.regionNoteTitle}
                </p>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{copy.regionNote}</p>
              </div>

              <LegalContactCard />
            </div>
          </aside>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
          <a
            href="#top"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
            {t.legal.backToTop}
          </a>
          <span className="text-xs text-muted-foreground">Hosanna Cloud · {copy.updated}</span>
        </div>
      </div>
    </div>
  );
}
