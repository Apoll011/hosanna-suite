// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { authClient } from "@/lib/auth/client";
import type { CachedAuthUser } from "@/lib/session/cache";
import { Surface } from "@hosanna/ui";
import { useState } from "react";

function readSetting(metadata: string | null | undefined): boolean {
  if (!metadata) return false;
  try {
    const value: unknown = JSON.parse(metadata);
    return Boolean(
      value &&
        typeof value === "object" &&
        "automaticallyAcceptResponsibilityAssignments" in value &&
        value.automaticallyAcceptResponsibilityAssignments === true,
    );
  } catch {
    return false;
  }
}

export function AssignmentAcceptanceSetting({
  user,
  onSaved,
  onError,
}: {
  user: CachedAuthUser | null;
  onSaved: (metadata: string) => void;
  onError: (message: string) => void;
}) {
  const [saving, setSaving] = useState(false);
  const enabled = readSetting(user?.metadata);

  const change = async (value: boolean) => {
    if (!user || saving) return;
    setSaving(true);
    try {
      let metadata: Record<string, unknown> = {};
      if (user.metadata) {
        try {
          const parsed: unknown = JSON.parse(user.metadata);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            metadata = parsed as Record<string, unknown>;
          }
        } catch {
          metadata = {};
        }
      }
      metadata.automaticallyAcceptResponsibilityAssignments = value;
      const json = JSON.stringify(metadata);
      await (authClient.updateUser as unknown as (input: { metadata: string }) => Promise<unknown>)({
        metadata: json,
      });
      onSaved(json);
    } catch {
      onError("Could not save your assignment preference. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Surface>
      <div className="flex items-start justify-between gap-5">
        <div className="max-w-2xl">
          <h3 className="text-title text-m3-text">Automatically accept responsibility assignments</h3>
          <p className="mt-1 text-muted">
            When enabled, new assignments are accepted automatically. Otherwise, each assignment
            requires your response.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Automatically accept responsibility assignments"
          disabled={!user || saving}
          onClick={() => void change(!enabled)}
          className={`relative mt-1 inline-flex h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
            enabled ? "bg-m3-primary" : "bg-m3-outline-variant"
          }`}
        >
          <span
            className={`mt-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              enabled ? "translate-x-5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
    </Surface>
  );
}
