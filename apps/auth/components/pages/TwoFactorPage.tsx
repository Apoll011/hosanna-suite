// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AuthLayout } from "@/components/AuthLayout";
import { OtpCodeInput } from "@/components/OtpCodeInput";
import { track } from "@/lib/analytics";
import { authClient } from "@/lib/auth/client";
import { useI18n } from "@/lib/ui/i18n";
import { redirectAfterSuccessfulAuth } from "@/lib/auth/redirect";
import { KeyRound, MailCheck, RefreshCw, Smartphone } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Checkbox, GoogleTextField, Tabs } from "@hosanna/ui";

type TwoFactorMethod = "totp" | "otp" | "backup";

export function TwoFactorPage() {
  const searchParams = useSearchParams();
  const { t } = useI18n();

  const [method, setMethod] = useState<TwoFactorMethod>("totp");
  const [code, setCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [otpSentMsg, setOtpSentMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    track("auth_two_factor_prompted", {});
  }, []);

  const handleSendOtp = async () => {
    setErrorMsg("");
    setOtpSentMsg("");
    setIsSendingOtp(true);
    const { error } = await authClient.twoFactor.sendOtp({});
    setIsSendingOtp(false);
    if (error) {
      setErrorMsg(error.message || "Failed to send OTP email.");
      return;
    }
    setOtpSentMsg("A new code was sent to your email.");
  };

  const handleSwitchMethod = (newMethod: TwoFactorMethod) => {
    setMethod(newMethod);
    setCode("");
    setBackupCode("");
    setIsVerified(false);
    setErrorMsg("");
    setOtpSentMsg("");
    if (newMethod === "otp") {
      void handleSendOtp();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (method === "backup") {
      if (!backupCode.trim()) {
        setErrorMsg(t("settings.twoFactor.codeRequired"));
        return;
      }
      setIsLoading(true);
      const { error } = await authClient.twoFactor.verifyBackupCode({
        code: backupCode.trim(),
        trustDevice,
      });
      setIsLoading(false);
      if (error) {
        track("auth_two_factor_failed", { method, reason: error.code || error.message });
        setErrorMsg(error.message || t("settings.twoFactor.codeInvalid"));
        return;
      }
    } else if (method === "otp") {
      if (!code.trim() || code.trim().length < 6) {
        setErrorMsg(t("settings.twoFactor.codeRequired"));
        return;
      }
      setIsLoading(true);
      const { error } = await authClient.twoFactor.verifyOtp({
        code: code.trim(),
        trustDevice,
      });
      setIsLoading(false);
      if (error) {
        track("auth_two_factor_failed", { method, reason: error.code || error.message });
        setErrorMsg(error.message || t("settings.twoFactor.codeInvalid"));
        return;
      }
      setIsVerified(true);
      await new Promise((r) => setTimeout(r, 700));
    } else {
      if (!code.trim() || code.trim().length < 6) {
        setErrorMsg(t("settings.twoFactor.codeRequired"));
        return;
      }
      setIsLoading(true);
      const { error } = await authClient.twoFactor.verifyTotp({
        code: code.trim(),
        trustDevice,
      });
      setIsLoading(false);
      if (error) {
        track("auth_two_factor_failed", { method, reason: error.code || error.message });
        setErrorMsg(error.message || t("settings.twoFactor.codeInvalid"));
        return;
      }
      setIsVerified(true);
      await new Promise((r) => setTimeout(r, 700));
    }

    track("auth_two_factor_verified", { method });
    await redirectAfterSuccessfulAuth(searchParams);
  };

  const getSubtitle = () => {
    if (method === "totp") return t("auth.twoFactor.subtitle");
    if (method === "otp") return "Enter the code sent to your email";
    return t("auth.twoFactor.useBackupCode");
  };

  return (
    <AuthLayout
      headerTitle={t("auth.twoFactor.title")}
      headerSubtitle={getSubtitle()}
      errorMsg={errorMsg}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <Tabs
          variant="pill"
          aria-label={t("auth.twoFactor.title")}
          value={method}
          onChange={(id) => handleSwitchMethod(id as TwoFactorMethod)}
          items={[
            { id: "totp", label: "App", icon: <Smartphone className="w-4 h-4" /> },
            { id: "otp", label: "Email", icon: <MailCheck className="w-4 h-4" /> },
            {
              id: "backup",
              label: t("auth.twoFactor.backupCodeLabel"),
              icon: <KeyRound className="w-4 h-4" />,
            },
          ]}
        />

        {otpSentMsg && method === "otp" && <Alert variant="success">{otpSentMsg}</Alert>}

        {method === "backup" ? (
          <GoogleTextField
            label={t("auth.twoFactor.backupCodeLabel")}
            placeholder={t("auth.twoFactor.backupCodePlaceholder")}
            value={backupCode}
            onChange={(e) => setBackupCode(e.target.value.trim())}
            // eslint-disable-next-line jsx-a11y/no-autofocus -- first-field focus is intentional
            autoFocus
          />
        ) : (
          <OtpCodeInput
            value={code}
            onChange={setCode}
            verified={isVerified}
            disabled={isLoading || isVerified}
            ariaLabel={t("settings.twoFactor.verificationCodeLabel")}
            verifiedLabel={t("settings.twoFactor.codeVerified")}
          />
        )}

        {method === "otp" && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => void handleSendOtp()}
              disabled={isSendingOtp}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-m3-primary hover:text-m3-primary-dark hover:underline disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSendingOtp ? "animate-spin" : ""}`} />
              <span>Resend email code</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-start pt-1">
          <Checkbox
            checked={trustDevice}
            onCheckedChange={setTrustDevice}
            label={
              <span className="text-xs sm:text-sm text-m3-secondary">
                {t("auth.login.rememberMe")}
              </span>
            }
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <Link
            href="/login"
            className="text-xs sm:text-sm font-medium text-m3-primary hover:text-m3-primary-dark hover:underline py-2"
          >
            {t("auth.forgotPassword.backToLogin")}
          </Link>

          <Button type="submit" size="md" isLoading={isLoading} className="rounded-full">
            {t("auth.twoFactor.verifyBtn")}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
