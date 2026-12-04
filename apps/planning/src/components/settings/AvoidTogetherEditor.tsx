/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { Button, SpringDropdown } from "@hosanna/ui";
import { X } from "lucide-react";

interface AvoidTogetherEditorProps {
  pairs: [string, string][];
  members: Array<{ id: string; name: string }>;
  disabled: boolean;
  enabled: boolean;
  onChange: (pairs: [string, string][]) => void;
}

export function AvoidTogetherEditor({
  pairs,
  members,
  disabled,
  enabled,
  onChange,
}: AvoidTogetherEditorProps) {
  const { t } = useI18n();
  const canAddPair = members.some((left, leftIndex) =>
    members
      .slice(leftIndex + 1)
      .some(
        (right) =>
          !pairs.some(
            ([first, second]) =>
              (first === left.id && second === right.id) ||
              (first === right.id && second === left.id),
          ),
      ),
  );

  const addPair = () => {
    for (let leftIndex = 0; leftIndex < members.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < members.length; rightIndex += 1) {
        const left = members[leftIndex]!;
        const right = members[rightIndex]!;
        const exists = pairs.some(
          ([first, second]) =>
            (first === left.id && second === right.id) ||
            (first === right.id && second === left.id),
        );
        if (!exists) {
          onChange([...pairs, [left.id, right.id]]);
          return;
        }
      }
    }
  };

  return (
    <div className="space-y-2 border-t border-m3-border pt-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-m3-text">
            {t("settings.responsibilities.avoidTogether")}
          </p>
          <p className="mt-0.5 text-caption">
            {enabled
              ? t("settings.responsibilities.avoidTogetherHint")
              : t("settings.responsibilities.avoidTogetherNeedsMultiple")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !enabled || !canAddPair}
          onClick={addPair}
        >
          {t("settings.responsibilities.addAvoidPair")}
        </Button>
      </div>
      {pairs.map((pair, index) => (
        <div
          key={`avoid-pair-${index}`}
          className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2"
        >
          {[0, 1].map((side) => {
            const selectedId = pair[side];
            const excludedId = pair[side === 0 ? 1 : 0];
            return (
              <span key={side} className="contents">
                {side === 1 && (
                  <span className="text-xs text-m3-secondary">
                    {t("settings.responsibilities.notWith")}
                  </span>
                )}
                <SpringDropdown
                  ariaLabel={`${t("settings.responsibilities.avoidTogether")} ${side + 1}`}
                  options={members
                    .filter((member) => member.id === selectedId || member.id !== excludedId)
                    .map((member) => ({ id: member.id, label: member.name }))}
                  mode="single"
                  selected={selectedId}
                  onChange={(memberId) => {
                    const next = [...pairs];
                    const updated: [string, string] = [...pair];
                    updated[side as 0 | 1] = memberId;
                    next[index] = updated;
                    onChange(next);
                  }}
                  disabled={disabled || members.length < 2}
                />
              </span>
            );
          })}
          <button
            type="button"
            aria-label={t("settings.responsibilities.removeAvoidPair")}
            disabled={disabled}
            onClick={() => onChange(pairs.filter((_, pairIndex) => pairIndex !== index))}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-m3-secondary hover:bg-m3-danger/10 hover:text-m3-danger focus-visible:outline-2 focus-visible:outline-m3-danger disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
