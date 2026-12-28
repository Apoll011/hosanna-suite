// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useI18n } from "@/lib/ui/i18n";

interface Requirement {
  key:
    | "passwordStrength.reqMinLength"
    | "passwordStrength.reqUppercase"
    | "passwordStrength.reqLowercase"
    | "passwordStrength.reqNumber"
    | "passwordStrength.reqSpecial";
  test: (p: string) => boolean;
}

const REQUIREMENTS: Requirement[] = [
  { key: "passwordStrength.reqMinLength", test: (p) => p.length >= 6 },
  { key: "passwordStrength.reqUppercase", test: (p) => /[A-Z]/.test(p) },
  { key: "passwordStrength.reqLowercase", test: (p) => /[a-z]/.test(p) },
  { key: "passwordStrength.reqNumber", test: (p) => /\d/.test(p) },
  { key: "passwordStrength.reqSpecial", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function getStrength(password: string): number {
  return REQUIREMENTS.filter((r) => r.test(password)).length;
}

const STRENGTH_LABEL_KEYS = [
  null,
  "passwordStrength.veryWeak",
  "passwordStrength.weak",
  "passwordStrength.fair",
  "passwordStrength.strong",
  "passwordStrength.veryStrong",
] as const;

const STRENGTH_COLORS = [
  "",
  "bg-m3-danger",
  "bg-m3-warning",
  "bg-m3-warning",
  "bg-m3-success",
  "bg-m3-success",
];
const STRENGTH_TEXT_COLORS = [
  "",
  "text-m3-danger",
  "text-m3-warning",
  "text-m3-warning",
  "text-m3-success",
  "text-m3-success",
];

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { t } = useI18n();
  const strength = getStrength(password);
  const strengthKey = STRENGTH_LABEL_KEYS[strength];

  return (
    <div className="space-y-2 px-1 animate-in fade-in duration-200" aria-live="polite">
      <div
        className="flex gap-1.5 h-1.5"
        aria-label={t("passwordStrength.ariaLabel", {
          strength,
          total: REQUIREMENTS.length,
        })}
      >
        {REQUIREMENTS.map((_, i) => (
          <div key={i} className="flex-1 overflow-hidden rounded-full bg-m3-border/70">
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-300 ${i < strength ? STRENGTH_COLORS[strength] : "w-0"}`}
              style={{ width: i < strength ? "100%" : "0%" }}
            />
          </div>
        ))}
      </div>

      <p
        className={`text-xs font-semibold ${STRENGTH_TEXT_COLORS[strength] || "text-m3-secondary"}`}
      >
        {strengthKey ? t(strengthKey) : ""}
      </p>

      <ul className="space-y-1">
        {REQUIREMENTS.map((req) => {
          const met = req.test(password);
          return (
            <li
              key={req.key}
              className={`text-[11px] flex items-center gap-1.5 font-medium ${met ? "text-m3-success" : "text-m3-secondary"}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${met ? "bg-m3-success" : "bg-m3-border"}`}
              />
              {t(req.key)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
