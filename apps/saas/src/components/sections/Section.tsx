// SPDX-License-Identifier: AGPL-3.0-only
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Container({
  children,
  className,
}: {
  children: ReactNode;
  className?: string | undefined;
}) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 sm:px-8", className)}>{children}</div>;
}

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <p className={cn("text-xs font-semibold tracking-[0.16em] text-primary uppercase", className)}>
      {children}
    </p>
  );
}

export function Heading({
  eyebrow,
  title,
  body,
  className,
  invert,
  level = 2,
}: {
  level?: 1 | 2;
  eyebrow?: string;
  title: string;
  body?: string;
  className?: string;
  invert?: boolean;
}) {
  const Tag = level === 1 ? "h1" : "h2";
  return (
    <div className={cn("max-w-2xl", className)}>
      {eyebrow ? (
        <Eyebrow className={invert ? "text-primary-bright" : ""}>{eyebrow}</Eyebrow>
      ) : null}
      <Tag
        className={cn(
          "mt-3 font-display text-3xl leading-[1.1] font-medium tracking-tight text-balance sm:text-[2.6rem]",
          invert ? "text-navy-foreground" : "text-foreground",
        )}
      >
        {title}
      </Tag>
      {body ? (
        <p
          className={cn(
            "mt-4 text-base leading-relaxed sm:text-lg",
            invert ? "text-navy-muted" : "text-muted-foreground",
          )}
        >
          {body}
        </p>
      ) : null}
    </div>
  );
}

const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
export const buttonStyles = {
  primary: cn(btn, "bg-primary text-primary-foreground hover:bg-primary-dark"),
  secondary: cn(btn, "bg-card text-foreground ring-1 ring-border hover:bg-accent"),
  ghostInvert: cn(
    btn,
    "bg-navy-foreground/5 text-navy-foreground ring-1 ring-navy-line backdrop-blur-sm hover:bg-navy-foreground/10 hover:ring-navy-glow/60",
  ),
  link: "inline-flex items-center gap-1 text-sm font-semibold text-primary-dark hover:text-primary",
};

export function ExternalLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
