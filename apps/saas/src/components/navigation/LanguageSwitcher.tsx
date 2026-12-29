// SPDX-License-Identifier: AGPL-3.0-only
import { LANGUAGES, getLanguageMeta, type Language } from "@hosanna/i18n";
import { usePresence } from "@hosanna/ui";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useLang, useSetLang, useT } from "@/i18n";
import { cn } from "@/lib/utils";

export function LanguageLinks({ onPick, className }: { onPick?: () => void; className?: string }) {
  const locale = useLang();
  const setLocale = useSetLang();

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {LANGUAGES.map((option) => {
        const selected = option.code === locale;
        return (
          <button
            key={option.code}
            type="button"
            aria-pressed={selected}
            onClick={() => {
              setLocale(option.code);
              onPick?.();
            }}
            className={cn(
              "flex min-h-10 w-full items-center justify-between gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors",
              selected
                ? "bg-primary-tint font-semibold text-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="text-base leading-none">
                {option.flag}
              </span>
              <span>{option.nativeLabel}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                {option.code}
              </span>
              {selected ? <Check className="h-4 w-4 text-primary" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useT();
  const locale = useLang();
  const setLocale = useSetLang();
  const [isOpen, setIsOpen] = useState(false);
  const panelMounted = usePresence(isOpen);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const current = getLanguageMeta(locale);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  return (
    <div className={cn("relative inline-block text-left", className)} ref={dropdownRef}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={t.nav.language}
        onClick={() => setIsOpen((open) => !open)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border/80 bg-card px-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span aria-hidden="true" className="text-sm leading-none">
          {current.flag}
        </span>
        <span>{current.code.toUpperCase()}</span>
      </button>

      {panelMounted && (
        <div
          aria-hidden={!isOpen}
          inert={!isOpen}
          className={cn(
            "absolute right-0 z-50 mt-2 w-48 origin-top-right rounded-xl border border-border bg-popover p-1.5 shadow-lg [--hosanna-origin:top_right]",
            isOpen ? "hosanna-surface-enter" : "hosanna-surface-exit",
          )}
        >
          {LANGUAGES.map((language) => {
            const selected = language.code === locale;
            return (
              <button
                key={language.code}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setLocale(language.code as Language);
                  setIsOpen(false);
                }}
                className={cn(
                  "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                  selected
                    ? "bg-primary-tint font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="text-base leading-none">
                    {language.flag}
                  </span>
                  <span>{language.nativeLabel}</span>
                </span>
                <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {language.code}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
