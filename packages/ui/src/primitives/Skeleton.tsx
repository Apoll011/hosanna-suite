// SPDX-License-Identifier: AGPL-3.0-only
import React from "react";
import { cn } from "../utils/cn";

export interface SkeletonProps {
  variant?: "text" | "rect" | "circle";
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ variant = "rect", className }) => {
  const variantClasses = {
    text: "h-4 w-full rounded-[var(--radius-sm)]",
    rect: "h-10 w-full rounded-[var(--radius-md)]",
    circle: "h-10 w-10 rounded-full",
  }[variant];

  return (
    <div
      aria-hidden="true"
      className={cn("bg-m3-sidebar border border-m3-border/40", variantClasses, className)}
    />
  );
};
