// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

process.env.SKIP_ENV_VALIDATION ??= "true";

const { getRegisteredTemplates, hasTemplate, registerEmailTemplate, renderEmailTemplate } =
  await import("../lib/services/email");

describe("email.service templates (no network)", () => {
  it("reports known built-in templates", () => {
    assert.equal(hasTemplate("welcome"), true);
    assert.equal(hasTemplate("verify-email"), true);
    assert.equal(hasTemplate("2fa-code"), true);
    assert.equal(hasTemplate("deletion-otp"), true);
    assert.equal(hasTemplate("org-deletion-otp"), true);
    assert.equal(hasTemplate("org-deleted"), true);
    assert.equal(hasTemplate("does-not-exist"), false);

    const registered = getRegisteredTemplates();
    assert.ok(registered.includes("welcome"));
    assert.ok(registered.includes("forgot-password"));
    assert.ok(registered.includes("deletion-otp"));
    assert.ok(registered.includes("org-deletion-otp"));
    assert.ok(registered.includes("org-deleted"));
    assert.ok(registered.length >= 25);
  });

  it("renders every registered template with missing optional data", () => {
    for (const name of getRegisteredTemplates()) {
      const html = renderEmailTemplate(name, {});
      assert.match(html, /<!DOCTYPE html>/i, name);
      assert.doesNotMatch(html, /\{\{[^{}]+\}\}/, name);
      assert.ok(html.length > 100, name);
    }
  });

  it("renders the deletion OTP and org deleted templates", () => {
    const accountOtpHtml = renderEmailTemplate("deletion-otp", {
      otp: "123456",
      expireMinutes: 10,
    });
    assert.ok(accountOtpHtml.includes("123456"));

    const orgOtpHtml = renderEmailTemplate("org-deletion-otp", {
      otp: "654321",
      churchName: "Grace Church",
      expireMinutes: 10,
    });
    assert.ok(orgOtpHtml.includes("654321"));
    assert.ok(orgOtpHtml.includes("Grace Church"));

    const orgDeletedHtml = renderEmailTemplate("org-deleted", {
      firstName: "Ada",
      churchName: "Grace Church",
    });
    assert.ok(orgDeletedHtml.includes("Grace Church"));
  });

  it("renders the welcome template with variables", () => {
    const html = renderEmailTemplate("welcome", {
      firstName: "Ada",
      dashboardUrl: "https://studio.hosanna.live/grace",
    });
    assert.ok(html.includes("Hosanna"));
    assert.ok(html.includes("https://studio.hosanna.live/grace"));
    assert.ok(html.includes("<!DOCTYPE html>") || html.includes("<html"));
  });

  it("normalizes common variable aliases across templates", () => {
    const welcome = renderEmailTemplate("welcome", {
      name: "Ada Lovelace",
      dashboardUrl: "https://studio.hosanna.live/grace",
    });
    assert.match(welcome, /Ada/);
    assert.match(welcome, /https:\/\/studio\.hosanna\.live\/grace/);

    const verification = renderEmailTemplate("verify-email", {
      firstName: "Ada",
      verifyLink: "https://auth.hosanna.live/verify",
      expiryTime: 30,
    });
    assert.match(verification, /https:\/\/auth\.hosanna\.live\/verify/);

    const otp = renderEmailTemplate("2fa-code", {
      firstName: "Ada",
      twoFactorCode: "123456",
      expireMinutes: 8,
    });
    assert.match(otp, /123456/);
    assert.match(otp, /8/);
  });

  it("supports raw HTML documents and wraps inline fragments in the email card layout", () => {
    const raw = renderEmailTemplate("<!DOCTYPE html><html><body>{{message}}</body></html>", {
      message: "raw",
    });
    assert.match(raw, /<body>raw<\/body>/);
    assert.equal(raw.includes('<div class="card">'), false);

    const fragment = renderEmailTemplate("<p>{{message}}</p>", { message: "inline" });
    assert.match(fragment, /<div class="card">/);
    assert.match(fragment, /<p>inline<\/p>/);
  });

  it("registers and renders a custom template without layout wrap", () => {
    const name = `test-custom-${Date.now()}`;
    registerEmailTemplate(name, `<p>Hello {{first_name}}</p>`, {
      wrapWithLayout: false,
      defaultSubject: "Hi",
    });
    assert.equal(hasTemplate(name), true);
    const html = renderEmailTemplate(name, { first_name: "Ada" });
    assert.equal(html.trim(), "<p>Hello Ada</p>");
  });

  it("describes every role attached to an invitation", () => {
    assert.equal(hasTemplate("church-invitation"), true);
    const html = renderEmailTemplate(
      "church-invitation",
      {
        church_name: "Grace Church",
        inviter_name: "Ada",
        invite_link: "https://auth.hosanna.live/invite/abc",
        roles: ["org.member", "org.admin", "planning.coordinator"],
      },
      "en",
    );

    assert.ok(html.includes("Grace Church"));
    assert.ok(html.includes("https://auth.hosanna.live/invite/abc"));
    assert.ok(html.includes("Member"));
    assert.ok(html.includes("Administrator"));
    assert.ok(html.includes("Service planner"));
    assert.ok(html.includes("Your invitation includes this access"));
  });

  it("localizes role names in role-change emails", () => {
    const html = renderEmailTemplate(
      "role-changed",
      {
        church_name: "Grace Church",
        new_role: "team.editor + org.inviter",
        roles: ["team.editor", "org.inviter"],
      },
      "pt-PT",
    );

    assert.ok(html.includes("Editor de equipas + Gestor de convites"));
    assert.equal(html.includes("team.editor"), false);
    assert.equal(html.includes("org.inviter"), false);
  });

  it("omits the access block when an invitation has no roles", () => {
    const html = renderEmailTemplate(
      "church-invitation",
      {
        church_name: "Grace Church",
        inviter_name: "Ada",
        invite_link: "https://auth.hosanna.live/invite/abc",
      },
      "en",
    );
    assert.equal(html.includes("Your invitation includes this access"), false);
  });
});
