// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AuthLayout } from "@/components/AuthLayout";
import { track } from "@/lib/analytics";
import { PasswordStrengthMeter } from "@/components/PasswordStrengthMeter";
import { SocialAuthButtons } from "@/components/SocialAuthButtons";
import { TurnstileWidget, type TurnstileHandle } from "@/components/TurnstileWidget";
import { authClient } from "@/lib/auth/client";
import { CURRENT_TERMS_VERSION } from "@hosanna/auth";
import { captchaFetchOptions, captchaRequired } from "@/lib/auth/captcha";
import { useI18n } from "@/lib/ui/i18n";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button, GoogleTextField } from "@hosanna/ui";

export function RegisterPage() {
  const { t } = useI18n();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const captchaRef = useRef<TurnstileHandle>(null);
  const submitPendingRef = useRef(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successState, setSuccessState] = useState(false);

  const passwordMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const submitSignUp = async (token: string) => {
    setIsLoading(true);
    track("auth_signup_attempted", { provider: "email", email: email.trim() });

    const { error } = await authClient.signUp.email({
      name: name.trim(),
      email: email.trim(),
      password,
      termsAcceptedVersion: CURRENT_TERMS_VERSION,
      fetchOptions: captchaFetchOptions(token),
    });
    setIsLoading(false);

    captchaRef.current?.reset();
    setCaptchaToken("");

    if (error) {
      track("auth_signup_failed", { provider: "email", reason: error.code || error.message });
      if (
        error.code === "POW_CHALLENGE_REQUIRED" ||
        (error as { status?: number })?.status === 423
      ) {
        setErrorMsg(t("auth.captcha.powChallenge"));
        return;
      }
      setErrorMsg(error.message || "Registration failed.");
      return;
    }

    track("auth_signup_succeeded", { provider: "email" });
    setSuccessState(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitPendingRef.current) return;
    setErrorMsg("");

    if (!name.trim() || !email.trim() || !password.trim()) {
      setErrorMsg("Please fill in all fields.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(t("auth.register.passwordMismatch"));
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t("auth.password.minLength"));
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg(t("auth.register.termsRequired"));
      return;
    }
    if (captchaRequired() && !captchaToken) {
      submitPendingRef.current = true;
      setErrorMsg(t("auth.captcha.pending"));
      setIsLoading(true);
      captchaRef.current?.show();
      return;
    }
    await submitSignUp(captchaToken);
  };

  if (successState) {
    return (
      <AuthLayout
        headerTitle={t("auth.register.successTitle")}
        headerSubtitle={t("auth.register.successDesc")}
        optionalLink="/login"
        optionalMsg={t("auth.register.loginLink")}
      >
        <div className="py-4 flex flex-col items-center text-center animate-in zoom-in-95 duration-300">
          <div className="w-16 h-16 mb-4 flex items-center justify-center bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-full">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <Link
            href="/login"
            className="inline-flex items-center justify-center h-10 px-6 rounded-full bg-m3-primary hover:bg-m3-primary-dark text-m3-on-primary font-medium text-sm transition-all"
          >
            {t("auth.register.loginLink")}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      headerTitle={t("auth.register.title")}
      headerSubtitle={t("auth.register.subtitle")}
      errorMsg={errorMsg}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <GoogleTextField
          label={t("auth.register.nameLabel")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          // eslint-disable-next-line jsx-a11y/no-autofocus -- first-field focus is intentional
          autoFocus
        />

        <GoogleTextField
          type="email"
          label={t("auth.register.emailLabel")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <GoogleTextField
            type={showPassword ? "text" : "password"}
            label={t("auth.register.passwordLabel")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />

          <GoogleTextField
            type={showPassword ? "text" : "password"}
            label={t("auth.register.confirmPasswordLabel")}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            error={passwordMismatch ? t("auth.register.passwordMismatch") : undefined}
          />
        </div>

        <div className="flex items-center justify-between px-0.5">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(e) => setShowPassword(e.target.checked)}
              className="w-4 h-4 rounded-sm border-m3-border text-m3-primary focus:ring-m3-primary bg-m3-card cursor-pointer"
            />
            <span className="text-xs sm:text-sm text-m3-secondary">
              {t("auth.register.showPassword")}
            </span>
          </label>
        </div>

        <div className="flex items-start gap-2.5">
          <input
            id="register-terms"
            type="checkbox"
            checked={acceptedTerms}
            onChange={(event) => setAcceptedTerms(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded-sm border-m3-border text-m3-primary focus:ring-m3-primary cursor-pointer"
          />
          <label
            htmlFor="register-terms"
            className="text-xs leading-snug text-m3-secondary cursor-pointer select-none"
          >
            {t("auth.register.termsPrefix")}{" "}
            <Link href="https://hosanna.live/terms" className="text-m3-primary hover:underline">
              {t("auth.register.termsLink")}
            </Link>{" "}
            {t("auth.register.termsAnd")}{" "}
            <Link href="https://hosanna.live/privacy" className="text-m3-primary hover:underline">
              {t("auth.register.privacyLink")}
            </Link>
          </label>
        </div>

        {password.length > 0 && <PasswordStrengthMeter password={password} />}

        <TurnstileWidget
          ref={captchaRef}
          onVerify={(token) => {
            setCaptchaToken(token);
            setErrorMsg((msg) => (msg === t("auth.captcha.pending") ? "" : msg));
            if (submitPendingRef.current) {
              submitPendingRef.current = false;
              void submitSignUp(token);
            }
          }}
          onExpire={() => {
            setCaptchaToken("");
            submitPendingRef.current = false;
            setIsLoading(false);
          }}
          onError={() => {
            submitPendingRef.current = false;
            setIsLoading(false);
            setErrorMsg(t("auth.captcha.failed"));
          }}
        />

        <div className="flex items-center justify-between gap-3 pt-2">
          <Link
            href="/login"
            className="text-xs sm:text-sm font-medium text-m3-primary hover:text-m3-primary-dark hover:underline py-2"
          >
            {t("auth.register.loginLink")}
          </Link>

          <Button type="submit" size="md" isLoading={isLoading} className="rounded-full">
            {t("auth.register.registerBtn")}
          </Button>
        </div>
      </form>

      <SocialAuthButtons
        onError={(err) => setErrorMsg(err)}
        disabled={isLoading || !acceptedTerms}
      />
    </AuthLayout>
  );
}
