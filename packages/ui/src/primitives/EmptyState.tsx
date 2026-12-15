/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React from "react";
import { Button } from "./Button";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  children?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  children,
  className = "",
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-10 sm:p-12 text-center rounded-lg border border-dashed border-m3-border bg-m3-sidebar/40 my-4 h-full min-h-48 w-full ${className}`}
    >
      {icon && (
        <div className="p-3 bg-m3-hover rounded-md text-m3-secondary mb-4" aria-hidden="true">
          {icon}
        </div>
      )}
      <h3 className="text-title text-m3-text">{title}</h3>
      <p className="text-muted max-w-sm mt-1.5 mb-6 text-pretty">{description}</p>
      {actionLabel && onAction && (
        <Button
          onClick={onAction}
          className="h-8 min-h-8 w-8 min-w-8 shrink-0 self-center justify-center p-0 sm:w-auto sm:min-w-0 sm:px-3"
          variant="primary"
        >
          {actionLabel}
        </Button>
      )}
      {children}
    </div>
  );
};
