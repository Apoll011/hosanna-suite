// SPDX-License-Identifier: AGPL-3.0-only
import React from "react";
import { getInitials } from "../utils/avatar";
import { cn } from "../utils/cn";

export interface AvatarProps {
  src?: string | null;
  name: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
} as const;

function sanitizeAvatarUrl(src?: string | null): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }
  return null;
}

export const Avatar: React.FC<AvatarProps> = ({ src, name, size = "md", className }) => {
  const safeSrc = sanitizeAvatarUrl(src);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold select-none",
        SIZE_CLASSES[size],
        safeSrc ? "bg-m3-sidebar text-m3-text" : "bg-m3-primary-light text-m3-primary",
        className,
      )}
    >
      {safeSrc ? (
        <img src={safeSrc} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  );
};
