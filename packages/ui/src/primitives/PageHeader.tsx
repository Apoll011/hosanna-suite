/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React from "react";

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

/** Page title row for settings/account-style screens. */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  actions,
  className = "",
}) => {
  return (
    <header
      className={`mb-4 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-6 ${className}`}
    >
      <div className="min-w-0">
        <h1 className="text-display text-m3-text">{title}</h1>
        {description && <p className="text-muted mt-1 max-w-2xl text-pretty">{description}</p>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-auto">
          {actions}
        </div>
      )}
    </header>
  );
};
