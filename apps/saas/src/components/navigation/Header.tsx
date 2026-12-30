// SPDX-License-Identifier: AGPL-3.0-only
import { Link, useLocation } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import { useState } from "react";

import { ExternalLink, buttonStyles } from "@/components/sections/Section";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { links } from "@/config/links";
import { studioLogo } from "@/data/products";
import { useT } from "@/i18n";

import { LanguageLinks, LanguageSwitcher } from "./LanguageSwitcher";
import { ProductsList } from "./ProductsMenu";

export function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Hosanna">
      <img src={studioLogo} alt="" width={24} height={32} className="h-7 w-auto rounded-lg" />
      <span className="font-display text-lg font-semibold tracking-tight text-foreground">
        Hosanna
      </span>
    </Link>
  );
}

const navLink =
  "relative whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground after:pointer-events-none after:absolute after:inset-x-3 after:bottom-1 after:h-[2px] after:rounded-full after:bg-primary after:opacity-0 after:transition-opacity data-[status=active]:text-foreground data-[status=active]:after:opacity-100";

export function Header() {
  const t = useT();
  const { pathname } = useLocation();
  const [productsOpen, setProductsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const productsActive = pathname.startsWith("/products");

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <Popover open={productsOpen} onOpenChange={setProductsOpen}>
        <PopoverAnchor asChild>
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
            <Logo />
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
              <PopoverTrigger
                data-status={productsActive ? "active" : undefined}
                className={`${navLink} inline-flex items-center gap-1`}
              >
                {t.nav.products}
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-150 ${productsOpen ? "rotate-180" : ""}`}
                />
              </PopoverTrigger>
              <PopoverContent
                align="center"
                collisionPadding={16}
                sideOffset={8}
                className="w-[min(76rem,calc(100vw-2rem))] overflow-hidden p-0 shadow-lift"
              >
                <ProductsList onPick={() => setProductsOpen(false)} />
              </PopoverContent>
              <Link to="/solutions" className={navLink}>
                {t.nav.solutions}
              </Link>
              <Link to="/pricing" className={navLink}>
                {t.nav.pricing}
              </Link>
              <Link to="/about" className={navLink}>
                {t.nav.about}
              </Link>
              <Link to="/contact" className={navLink}>
                {t.nav.contact}
              </Link>
            </nav>
            <div className="hidden items-center gap-2 lg:flex">
              <LanguageSwitcher />
              <ExternalLink
                href={links.signIn}
                className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent"
              >
                {t.nav.signIn}
              </ExternalLink>
              <ExternalLink
                href={links.getStarted}
                className={`${buttonStyles.primary} whitespace-nowrap`}
              >
                {t.nav.getStarted}
              </ExternalLink>
            </div>
            <ExternalLink
              href={links.getStarted}
              className={`${buttonStyles.primary} ml-auto hidden whitespace-nowrap sm:inline-flex lg:hidden`}
            >
              {t.nav.getStarted}
            </ExternalLink>
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-foreground hover:bg-accent lg:hidden"
                aria-label={t.nav.menu}
              >
                <Menu className="h-5 w-5" />
              </SheetTrigger>
              <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
                <SheetTitle className="sr-only">{t.nav.menu}</SheetTitle>
                <div className="flex flex-col gap-6 pt-6">
                  <div>
                    <p className="mb-3 font-display text-lg font-medium">{t.nav.products}</p>
                    <ProductsList compact onPick={() => setMobileOpen(false)} />
                  </div>
                  <div className="flex flex-col border-t border-border pt-4">
                    <Link
                      to="/solutions"
                      onClick={() => setMobileOpen(false)}
                      className="py-3 text-base font-medium"
                    >
                      {t.nav.solutions}
                    </Link>
                    <Link
                      to="/pricing"
                      onClick={() => setMobileOpen(false)}
                      className="py-3 text-base font-medium"
                    >
                      {t.nav.pricing}
                    </Link>
                    <Link
                      to="/about"
                      onClick={() => setMobileOpen(false)}
                      className="py-3 text-base font-medium"
                    >
                      {t.nav.about}
                    </Link>
                    <Link
                      to="/contact"
                      onClick={() => setMobileOpen(false)}
                      className="py-3 text-base font-medium"
                    >
                      {t.nav.contact}
                    </Link>
                  </div>
                  <div className="border-t border-border pt-4">
                    <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                      {t.nav.language}
                    </p>
                    <LanguageLinks onPick={() => setMobileOpen(false)} />
                  </div>
                  <div className="grid gap-2 border-t border-border pt-4">
                    <ExternalLink href={links.getStarted} className={buttonStyles.primary}>
                      {t.nav.getStarted}
                    </ExternalLink>
                    <ExternalLink href={links.signIn} className={buttonStyles.secondary}>
                      {t.nav.signIn}
                    </ExternalLink>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </PopoverAnchor>
      </Popover>
    </header>
  );
}
