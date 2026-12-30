// SPDX-License-Identifier: AGPL-3.0-only
import type { JSX } from "react";

import { getActiveLocale, locales, type Locale } from "@/lib/locale";

export const SITE_URL = "https://hosanna.live";
export const SITE_NAME = "Hosanna";
export const OG_IMAGE = `${SITE_URL}/og-image.jpg`;
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT = "Hosanna, connected apps for the whole church";
export const CONTACT_EMAIL = "hosanna.songbook@gmail.com";
export const SITE_KEYWORDS =
  "hosanna, hosanna studio, church software, worship planning, songbook app, chordpro, cancioneiro digital, planeamento de cultos, aplicaciones para iglesias, planificación de cultos";

const OG_LOCALES: Record<Locale, string> = {
  pt: "pt_PT",
  en: "en_US",
  es: "es_ES",
};

const HREFLANG: Record<Locale, string> = {
  pt: "pt",
  en: "en",
  es: "es",
};

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue | undefined };

export type JsonLdObject = { [key: string]: JsonValue | undefined };

export type PageHeadOptions = {
  title: string;
  description: string;
  path: string;
  keywords?: string;
  type?: "website" | "article";
  noindex?: boolean;
  jsonLd?: JsonLdObject[];
};

type HeadMeta = JSX.IntrinsicElements["meta"];
type HeadLink = JSX.IntrinsicElements["link"];
type JsonLdMeta = HeadMeta & { "script:ld+json": JsonLdObject };

export type PageHead = {
  meta: HeadMeta[];
  links: HeadLink[];
};

export function canonicalUrl(path: string): string {
  const clean = (path.split(/[?#]/)[0] ?? "/").trim();
  if (!clean || clean === "/") return SITE_URL;
  const withSlash = clean.startsWith("/") ? clean : `/${clean}`;
  return `${SITE_URL}${withSlash.replace(/\/+$/, "")}`;
}

export const DEFAULT_ROBOTS = "index, follow, max-image-preview:large, max-snippet:-1";

export const SITE_JSON_LD: JsonLdObject = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Hosanna Studio",
      alternateName: ["Hosanna", "Hosanna Suite"],
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        "@id": `${SITE_URL}/#logo`,
        url: `${SITE_URL}/apple-touch-icon.png`,
        width: 180,
        height: 180,
      },
      email: CONTACT_EMAIL,
      sameAs: [
        "https://blog.hosanna.live",
        "https://github.com/Apoll011/Hosanna",
        "https://github.com/Apoll011/hosanna-suite",
        "https://www.instagram.com/hosanna.songbook",
        "https://studio.hosanna.live",
        "https://planning.hosanna.live",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: ["Hosanna Studio", "Hosanna Suite"],
      description:
        "Connected apps for the whole church: music, planning, people, presentation and giving on one platform.",
      inLanguage: ["pt", "en", "es"],
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#studio`,
      name: "Hosanna Studio",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, Android, iOS",
      url: SITE_URL,
      description:
        "Church software for worship teams: ChordPro song library, service planning, teams, presentation and giving.",
      featureList: [
        "ChordPro song library",
        "Service planning",
        "Per-musician transpose and capo",
        "Teams, roles and permissions",
        "Presentation and giving tools in development",
        "Portuguese, English and Spanish",
      ],
      offers: {
        "@type": "Offer",
        priceCurrency: "EUR",
        description: "Flat monthly or annual pricing per church with a 14-day free trial",
      },
      author: { "@id": `${SITE_URL}/#organization` },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

function breadcrumbName(title: string, path: string): string {
  if (path === "/") return SITE_NAME;
  return title.replace(/\s*\|\s*Hosanna.*$/, "").trim() || title;
}

function breadcrumbJsonLd(title: string, path: string, url: string): JsonLdObject {
  const itemListElement: JsonValue[] = [
    { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL },
  ];
  if (path !== "/") {
    itemListElement.push({
      "@type": "ListItem",
      position: 2,
      name: breadcrumbName(title, path),
      item: url,
    });
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement,
  };
}

function pageJsonLd(options: {
  title: string;
  description: string;
  path: string;
  url: string;
  locale: Locale;
}): JsonLdObject {
  const { title, description, path, url, locale } = options;
  const isContact = path === "/contact";
  return {
    "@context": "https://schema.org",
    "@type": isContact ? "ContactPage" : "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: locale,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#organization` },
    ...(path === "/" ? {} : { breadcrumb: { "@id": `${url}#breadcrumb` } }),
  };
}

export function pageHead(options: PageHeadOptions): PageHead {
  const {
    title,
    description,
    path,
    keywords,
    type = "website",
    noindex = false,
    jsonLd = [],
  } = options;
  const url = canonicalUrl(path);
  const locale = getActiveLocale();
  const meta: HeadMeta[] = [{ title }, { name: "description", content: description }];
  if (keywords) meta.push({ name: "keywords", content: keywords });
  meta.push(
    {
      name: "robots",
      content: noindex ? "noindex, nofollow" : DEFAULT_ROBOTS,
    },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: type },
    { property: "og:url", content: url },
    { property: "og:image", content: OG_IMAGE },
    { property: "og:image:width", content: String(OG_IMAGE_WIDTH) },
    { property: "og:image:height", content: String(OG_IMAGE_HEIGHT) },
    { property: "og:image:alt", content: OG_IMAGE_ALT },
    { property: "og:locale", content: OG_LOCALES[locale] },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: OG_IMAGE },
    { name: "twitter:image:alt", content: OG_IMAGE_ALT },
  );
  const structuredData: JsonLdObject = {
    "@context": "https://schema.org",
    "@graph": [
      pageJsonLd({ title, description, path, url, locale }),
      breadcrumbJsonLd(title, path, url),
      ...jsonLd,
    ],
  };
  const jsonLdMeta: JsonLdMeta = { "script:ld+json": structuredData };
  meta.push(jsonLdMeta);

  const links: HeadLink[] = [
    { rel: "canonical", href: url },
    ...locales.map((code) => ({ rel: "alternate", hrefLang: HREFLANG[code], href: url })),
    { rel: "alternate", hrefLang: "x-default", href: url },
  ];

  return { meta, links };
}
