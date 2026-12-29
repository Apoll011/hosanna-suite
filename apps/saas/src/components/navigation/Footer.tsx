// SPDX-License-Identifier: AGPL-3.0-only
import { Link } from "@tanstack/react-router";

import { ExternalLink } from "@/components/sections/Section";
import { links } from "@/config/links";
import { products, roleIds, studioLogo } from "@/data/products";
import { useT } from "@/i18n";
import { reopenCookieBanner } from "@/lib/consent";

import { LanguageLinks } from "./LanguageSwitcher";

const fl = "text-sm text-navy-muted hover:text-navy-foreground";

export function Footer() {
  const t = useT();
  return (
    <footer className="border-t border-navy-line bg-navy-deep text-navy-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.4fr_repeat(5,minmax(0,1fr))]">
        <div className="max-w-xs">
          <div className="flex items-center gap-2.5">
            <img src={studioLogo} alt="" width={24} height={32} className="h-7 w-auto rounded-lg" />
            <span className="font-display text-lg font-semibold">Hosanna</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-navy-muted">{t.footer.tagline}</p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-navy-foreground uppercase">
            {t.footer.productsTitle}
          </p>
          <ul className="mt-4 grid gap-2.5">
            {products.map((p) => (
              <li key={p.id}>
                <Link to="/products/$productId" params={{ productId: p.id }} className={fl}>
                  {t.products[p.id].name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-navy-foreground uppercase">
            {t.footer.solutionsTitle}
          </p>
          <ul className="mt-4 grid gap-2.5">
            {roleIds.map((r) => (
              <li key={r}>
                <Link to="/solutions/$role" params={{ role: r }} className={fl}>
                  {t.solutions.roles[r].title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-navy-foreground uppercase">
            {t.footer.companyTitle}
          </p>
          <ul className="mt-4 grid gap-2.5">
            <li>
              <Link to="/about" className={fl}>
                {t.nav.about}
              </Link>
            </li>
            <li>
              <Link to="/pricing" className={fl}>
                {t.nav.pricing}
              </Link>
            </li>
            <li>
              <ExternalLink href={links.signIn} className={fl}>
                {t.nav.signIn}
              </ExternalLink>
            </li>
            <li>
              <ExternalLink href={links.site} className={fl}>
                {t.footer.mainSite}
              </ExternalLink>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-navy-foreground uppercase">
            {t.footer.legalTitle}
          </p>
          <ul className="mt-4 grid gap-2.5">
            <li>
              <Link to="/docs" className={fl}>
                {t.footer.docs}
              </Link>
            </li>
            <li>
              <Link to="/contact" className={fl}>
                {t.footer.contact}
              </Link>
            </li>
            <li>
              <ExternalLink href={links.blog} className={fl}>
                {t.footer.blog}
              </ExternalLink>
            </li>
            <li>
              <Link to="/terms" className={fl}>
                {t.footer.terms}
              </Link>
            </li>
            <li>
              <Link to="/privacy" className={fl}>
                {t.footer.privacy}
              </Link>
            </li>
            <li>
              <Link to="/subprocessors" className={fl}>
                {t.footer.subprocessors}
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => reopenCookieBanner()}
                className={`${fl} cursor-pointer text-left`}
              >
                {t.cookieConsent.cookieSettings}
              </button>
            </li>
          </ul>
        </div>
        <div className="[&_a]:text-navy-muted [&_a:hover]:bg-navy-soft [&_a:hover]:text-navy-foreground">
          <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-navy-foreground uppercase">
            {t.nav.language}
          </p>
          <LanguageLinks className="-mx-3" />
        </div>
      </div>
      <div className="border-t border-navy-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-navy-muted sm:px-8">
          <p>© Hosanna. {t.footer.rights}</p>
          <div className="flex items-center gap-4">
            <span>AGPL-3.0</span>
            <ExternalLink href={links.githubSuite} className="hover:text-navy-foreground">
              GitHub
            </ExternalLink>
          </div>
        </div>
      </div>
    </footer>
  );
}
