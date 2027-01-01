// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AuthLayout } from "@/components/AuthLayout";
import { PasswordStrengthMeter } from "@/components/PasswordStrengthMeter";
import { TurnstileWidget, type TurnstileHandle } from "@/components/TurnstileWidget";
import { track } from "@/lib/analytics";
import { authClient } from "@/lib/auth/client";
import { CURRENT_TERMS_VERSION } from "@hosanna/auth";
import { captchaFetchOptions, captchaRequired } from "@/lib/auth/captcha";
import { useI18n } from "@/lib/ui/i18n";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Spinner, GoogleTextField } from "@hosanna/ui";

export function NewOrganizationPage() {
  const router = useRouter();
  const { t } = useI18n();

  const [step, setStep] = useState(1);
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const captchaRef = useRef<TurnstileHandle>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const passwordMismatch = confirmPassword.length > 0 && adminPassword !== confirmPassword;

  useEffect(() => {
    const trimmed = orgSlug.trim();
    if (!trimmed) {
      setSlugStatus("idle");
      return;
    }
    setSlugStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const { error } = await authClient.organization.checkSlug({ slug: trimmed });
        setSlugStatus(error ? "taken" : "available");
      } catch {
        setSlugStatus("idle");
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [orgSlug]);

  const isStep1Valid = orgName.trim() !== "" && orgSlug.trim() !== "" && slugStatus === "available";
  const isStep2Valid = adminName.trim() !== "" && adminEmail.trim() !== "";
  const isStep3Valid =
    adminPassword.trim() !== "" &&
    adminPassword === confirmPassword &&
    agreedToTerms &&
    (!captchaRequired() || !!captchaToken);

  const handleNext = () => {
    setErrorMsg("");
    if (step === 1 && isStep1Valid) setStep(2);
    else if (step === 2 && isStep2Valid) setStep(3);
  };

  const handleBack = () => {
    setErrorMsg("");
    if (step > 1) setStep(step - 1);
  };

  const handleCreateSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!isStep3Valid) return;

    setErrorMsg("");
    setIsLoading(true);
    track("auth_signup_attempted", { provider: "email", email: adminEmail.trim() });

    try {
      const { error: signUpError, data } = await authClient.signUp.email({
        name: adminName.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
        termsAcceptedVersion: CURRENT_TERMS_VERSION,
        fetchOptions: captchaFetchOptions(captchaToken),
      });

      if (signUpError) {
        track("auth_signup_failed", {
          provider: "email",
          reason: signUpError.code || signUpError.message,
        });
        throw new Error(signUpError.message || "Failed to create account.");
      }
      track("auth_signup_succeeded", { provider: "email" });

      const { data: orgData, error: orgError } = await authClient.organization.create({
        name: orgName.trim(),
        slug: orgSlug.trim(),
        userId: data.user.id,
      });

      if (orgError) throw new Error(orgError.message || "Failed to create organization.");
      track("auth_org_created", {
        org_id: (orgData as { id?: string } | null)?.id,
        has_logo: false,
      });

      setIsLoading(false);
      setIsSuccess(true);

      setTimeout(() => {
        router.replace(
          `/login?message=${encodeURIComponent("Organization created! You can sign in now.")}`,
        );
      }, 2000);
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || "Failed to create organization.");
      setIsLoading(false);
      captchaRef.current?.reset();
      setCaptchaToken("");
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 1 && isStep1Valid) handleNext();
    else if (step === 2 && isStep2Valid) handleNext();
    else if (step === 3 && isStep3Valid) void handleCreateSubmit();
  };

  const getStepSubtitle = () => {
    if (step === 1) return t("onboarding.step1Desc");
    if (step === 2) return t("auth.register.subtitle");
    return t("auth.resetPassword.subtitle");
  };

  return (
    <AuthLayout
      headerTitle={t("onboarding.createOrgTab")}
      headerSubtitle={getStepSubtitle()}
      errorMsg={errorMsg}
    >
      {isSuccess ? (
        <div className="py-8 flex flex-col items-center justify-center text-center animate-in zoom-in-95 duration-300">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/50 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <p className="text-m3-secondary text-sm">{t("auth.resetPassword.successDesc")}</p>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2 text-xs font-medium text-m3-secondary">
              <span>Step {step} of 3</span>
              <span>
                {step === 1
                  ? t("settings.workspace.title")
                  : step === 2
                    ? t("settings.roles.admin")
                    : t("settings.tabs.account")}
              </span>
            </div>
            <div className="w-full bg-m3-sidebar h-1 rounded-full overflow-hidden">
              <div
                className="bg-m3-primary h-full transition-[width] duration-300 rounded-full"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {step === 1 && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <GoogleTextField
                  label={t("onboarding.orgNameLabel")}
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  // eslint-disable-next-line jsx-a11y/no-autofocus -- first-field focus is intentional
                  autoFocus
                />
                <GoogleTextField
                  label={t("onboarding.slugLabel")}
                  value={orgSlug}
                  onChange={(e) => setOrgSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                  error={slugStatus === "taken" ? t("onboarding.slugTaken") : undefined}
                  helperText={
                    slugStatus === "checking"
                      ? t("onboarding.checkingSlug")
                      : slugStatus === "available"
                        ? t("onboarding.slugAvailable")
                        : "studio.hosanna.live/slug"
                  }
                  trailingIcon={
                    slugStatus === "checking" ? (
                      <Spinner size="sm" />
                    ) : slugStatus === "available" ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : slugStatus === "taken" ? (
                      <XCircle className="w-4 h-4 text-m3-danger" />
                    ) : undefined
                  }
                />
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <GoogleTextField
                  label={t("auth.register.nameLabel")}
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  autoComplete="name"
                  // eslint-disable-next-line jsx-a11y/no-autofocus -- first-field focus is intentional
                  autoFocus
                />
                <GoogleTextField
                  type="email"
                  label={t("auth.register.emailLabel")}
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <GoogleTextField
                  type={showPassword ? "text" : "password"}
                  label={t("auth.register.passwordLabel")}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  autoComplete="new-password"
                  // eslint-disable-next-line jsx-a11y/no-autofocus -- first-field focus is intentional
                  autoFocus
                />

                <GoogleTextField
                  type={showPassword ? "text" : "password"}
                  label={t("auth.register.confirmPasswordLabel")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  error={passwordMismatch ? t("auth.register.passwordMismatch") : undefined}
                />

                <div className="flex items-center justify-between px-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={(e) => setShowPassword(e.target.checked)}
                      className="w-4 h-4 rounded-sm border-m3-border text-m3-primary focus:ring-m3-primary cursor-pointer"
                    />
                    <span className="text-xs sm:text-sm text-m3-secondary">
                      {t("auth.register.showPassword")}
                    </span>
                  </label>
                </div>

                {adminPassword.length > 0 && <PasswordStrengthMeter password={adminPassword} />}

                <TurnstileWidget ref={captchaRef} onVerify={setCaptchaToken} />

                <div className="flex items-start gap-2.5 pt-1">
                  <input
                    type="checkbox"
                    id="org-terms"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded-sm border-m3-border text-m3-primary focus:ring-m3-primary cursor-pointer"
                  />
                  <label
                    htmlFor="org-terms"
                    className="text-xs sm:text-sm text-m3-secondary leading-snug cursor-pointer select-none"
                  >
                    {t("auth.register.termsPrefix")}{" "}
                    <Link
                      href="https://hosanna.live/terms"
                      className="text-m3-primary hover:underline"
                    >
                      {t("auth.register.termsLink")}
                    </Link>{" "}
                    {t("auth.register.termsAnd")}{" "}
                    <Link
                      href="https://hosanna.live/privacy"
                      className="text-m3-primary hover:underline"
                    >
                      {t("auth.register.privacyLink")}
                    </Link>
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-m3-secondary hover:text-m3-text py-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t("common.back")}</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  className="text-xs sm:text-sm font-medium text-m3-primary hover:underline py-2"
                >
                  {t("auth.register.loginLink")}
                </Link>
              )}

              {step < 3 ? (
                <Button
                  type="button"
                  size="md"
                  onClick={handleNext}
                  disabled={step === 1 ? !isStep1Valid : !isStep2Valid}
                  className="rounded-full"
                >
                  {t("settings.twoFactor.continue")}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="md"
                  onClick={() => void handleCreateSubmit()}
                  isLoading={isLoading}
                  disabled={!isStep3Valid || isLoading}
                  className="rounded-full"
                >
                  {t("onboarding.createOrgBtn")}
                </Button>
              )}
            </div>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
