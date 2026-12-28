// SPDX-License-Identifier: AGPL-3.0-only
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import React from "react";
import { cn } from "../utils/cn";

export interface AlertProps {
  variant?: "info" | "success" | "warning" | "danger";
  title?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}

const VARIANT_STYLES = {
  info: {
    container: "border-m3-primary/25 bg-m3-primary/8 text-m3-text",
    iconClass: "text-m3-primary",
    Icon: Info,
  },
  success: {
    container: "border-m3-success/25 bg-m3-success/10 text-m3-text",
    iconClass: "text-m3-success",
    Icon: CheckCircle2,
  },
  warning: {
    container: "border-m3-warning/30 bg-m3-warning/10 text-m3-text",
    iconClass: "text-m3-warning",
    Icon: AlertTriangle,
  },
  danger: {
    container: "border-m3-danger/30 bg-m3-danger/10 text-m3-danger",
    iconClass: "text-m3-danger",
    Icon: AlertCircle,
  },
} as const;

export const Alert: React.FC<AlertProps> = ({
  variant = "info",
  title,
  children,
  action,
  onDismiss,
  dismissLabel = "Dismiss",
  className,
}) => {
  const { container, iconClass, Icon } = VARIANT_STYLES[variant];
  const role = variant === "danger" || variant === "warning" ? "alert" : "status";

  return (
    <div
      role={role}
      className={cn(
        "flex items-start gap-3 rounded-[var(--radius-lg)] border px-4 py-3 text-sm",
        container,
        className,
      )}
    >
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", iconClass)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-m3-text">{title}</p>}
        <div className={cn(title ? "mt-0.5 text-muted" : "leading-relaxed")}>{children}</div>
        {action && <div className="mt-2.5">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-m3-secondary hover:bg-m3-hover hover:text-m3-text transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
