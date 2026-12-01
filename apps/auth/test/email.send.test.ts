// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

process.env.SKIP_ENV_VALIDATION ??= "true";

const email = await import("../lib/services/email.js");
const { getResendClient } = await import("../lib/services/resend.js");
const resendEmails = getResendClient().emails as unknown as {
  send: (payload: unknown) => Promise<unknown>;
};
const originalSend = resendEmails.send;
const originalConsoleError = console.error;

afterEach(() => {
  Object.defineProperty(resendEmails, "send", {
    configurable: true,
    value: originalSend,
  });
  console.error = originalConsoleError;
});

function mockSend(
  implementation: (payload: Record<string, unknown>) => Promise<unknown>,
): Array<Record<string, unknown>> {
  const payloads: Array<Record<string, unknown>> = [];
  Object.defineProperty(resendEmails, "send", {
    configurable: true,
    value: async (payload: Record<string, unknown>) => {
      payloads.push(payload);
      return implementation(payload);
    },
  });
  return payloads;
}

const success = async () => ({ data: { id: "email_1" }, error: null });

describe("email sending payloads", () => {
  it("preserves optional fields, serializes dates, and supplies empty HTML when no body is given", async () => {
    const payloads = mockSend(success);
    const date = new Date("2026-12-15T10:00:00.000Z");
    const result = await email.sendEmail({
      to: ["one@example.com", "two@example.com"],
      subject: "Manual",
      from: "Hosanna <noreply@example.com>",
      cc: "copy@example.com",
      bcc: ["hidden@example.com"],
      replyTo: "support@example.com",
      scheduledAt: date,
      attachments: [{ filename: "guide.txt", content: "text" }],
      headers: { "X-Campaign": "test" },
      tags: [{ name: "type", value: "manual" }],
    });
    assert.deepEqual(result, { id: "email_1" });
    assert.deepEqual(payloads[0], {
      from: "Hosanna <noreply@example.com>",
      to: ["one@example.com", "two@example.com"],
      subject: "Manual",
      html: "",
      cc: "copy@example.com",
      bcc: ["hidden@example.com"],
      replyTo: "support@example.com",
      scheduledAt: date.toISOString(),
      attachments: [{ filename: "guide.txt", content: "text" }],
      headers: { "X-Campaign": "test" },
      tags: [{ name: "type", value: "manual" }],
    });
  });

  it("sends text-only content and leaves a string schedule unchanged", async () => {
    const payloads = mockSend(success);
    await email.sendEmail({
      to: "person@example.com",
      subject: "Plain text",
      text: "Plain body",
      from: "mail@example.com",
      scheduledAt: "in 2 hours",
    });
    assert.deepEqual(payloads[0], {
      from: "mail@example.com",
      to: "person@example.com",
      subject: "Plain text",
      text: "Plain body",
      scheduledAt: "in 2 hours",
    });
    assert.equal(typeof payloads[0]?.from, "string");
    assert.equal("html" in (payloads[0] ?? {}), false);
  });

  it("maps provider errors to a rejected delivery error and logs the failure", async () => {
    mockSend(async () => ({ data: null, error: { message: "rejected by provider" } }));
    const logs: unknown[][] = [];
    console.error = (...args: unknown[]) => logs.push(args);
    await assert.rejects(
      email.sendEmail({ to: "person@example.com", subject: "Failure", text: "body" }),
      /Email delivery failed: rejected by provider/,
    );
    assert.equal(logs.length, 2);
    assert.match(String(logs[0]?.[0]), /Failed to send email/);
    assert.match(String(logs[1]?.[0]), /Exception sending email/);
  });

  it("normalizes variables and renders a registered template before sending", async () => {
    const payloads = mockSend(success);
    await email.sendTemplateEmail({
      to: "ada@example.com",
      template: "welcome",
      variables: { name: "Ada Lovelace", dashboardUrl: "https://studio.example/team" },
      from: "custom@example.com",
      locale: "en-US",
    });
    assert.equal(payloads.length, 1);
    assert.match(String(payloads[0]?.subject), /Welcome/);
    assert.match(String(payloads[0]?.html), /Ada/);
    assert.match(String(payloads[0]?.html), /https:\/\/studio\.example\/team/);
    assert.equal(payloads[0]?.from, "custom@example.com");
  });

  it("sends a custom template with an explicit subject and forwarded tags", async () => {
    const payloads = mockSend(success);
    const template = `send-custom-${Date.now()}`;
    email.registerEmailTemplate(template, "<p>{{value}}</p>", {
      wrapWithLayout: false,
      defaultSubject: "Default subject",
    });
    await email.sendTemplateEmail({
      to: "ada@example.com",
      template,
      variables: { value: "safe & sound" },
      subject: "Explicit subject",
      tags: [{ name: "purpose", value: "test" }],
    });
    assert.equal(payloads[0]?.subject, "Explicit subject");
    assert.equal(payloads[0]?.html, "<p>safe &amp; sound</p>");
    assert.deepEqual(payloads[0]?.tags, [{ name: "purpose", value: "test" }]);
  });
});

describe("email convenience senders", () => {
  it("routes the built-in sender helpers to their registered templates", async () => {
    const payloads = mockSend(success);
    const to = "ada@example.com";
    const church = {
      church_name: "Grace Church",
      inviter_name: "Ada",
      invite_link: "https://auth.example/invite",
      workspace_url: "https://studio.example/grace",
      workspace_settings_url: "https://studio.example/grace/settings",
      plan: "Cloud",
      new_role: "org.member",
      new_email: "new@example.com",
      confirm_email_link: "https://auth.example/confirm",
      roles: ["org.member"],
    };

    const sends: Array<Promise<unknown>> = [
      email.sendWelcomeEmail(to, { firstName: "Ada" }),
      email.sendVerificationEmail(to, { verifyLink: "https://example/verify" }),
      email.sendPasswordResetEmail(to, { resetLink: "https://example/reset" }),
      email.sendOtpEmail(to, { code: "123456" }),
      email.sendPasswordResetSuccessEmail(to),
      email.sendAccountLockedEmail(to, { lockoutMinutes: 10 }),
      email.sendChangeEmailVerificationEmail(to, {
        new_email: "new@example.com",
        confirm_email_link: "https://example/confirm",
      }),
      email.sendEmailChangedSuccessEmail(to, { new_email: "new@example.com" }),
      email.sendAccountDeletedEmail(to, {}),
      email.sendDeletionOtpEmail(to, { otp: "123456" }),
      email.sendOrgDeletionOtpEmail(to, { church_name: "Grace Church", otp: "123456" }),
      email.sendOrgDeletedEmail(to, { church_name: "Grace Church" }),
      email.sendChurchInvitationEmail(to, church),
      email.sendJoinRequestReceivedEmail(to, { church_name: "Grace Church" }),
      email.sendJoinRequestApprovedEmail(to, church),
      email.sendJoinRequestDeniedEmail(to, { church_name: "Grace Church" }),
      email.sendPromotedToAdminEmail(to, church),
      email.sendRoleChangedEmail(to, church),
      email.sendRemovedFromChurchEmail(to, { church_name: "Grace Church" }),
      email.sendTrialStartedEmail(to, church),
      email.sendTrialEndedEmail(to, church),
      email.sendTrialExpiredEmail(to, church),
      email.sendSubscribedEmail(to, church),
      email.sendCanceledEmail(to, church),
    ];
    const results = await Promise.all(sends);
    assert.equal(results.length, sends.length);
    assert.equal(payloads.length, sends.length);
    assert.ok(payloads.every((payload) => typeof payload.subject === "string" && payload.subject));
    assert.ok(payloads.every((payload) => typeof payload.html === "string" && payload.html));
  });
});
