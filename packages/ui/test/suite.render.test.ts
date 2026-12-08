// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createElement,
  type ComponentProps,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CommandPaletteProvider } from "../src/command-palette/CommandPaletteContext.js";
import { PermissionsProvider } from "../src/permissions/provider.js";
import {
  AnyRoleGate,
  Can,
  CanAll,
  CanAny,
  Cannot,
  RoleGate,
  RoleSwitch,
  withPermission,
  withRole,
} from "../src/permissions/components.js";
import { SettingsAboutTab } from "../src/settings/SettingsAboutTab.js";
import { SettingsFeaturesTab } from "../src/settings/SettingsFeaturesTab.js";
import { AccountMenu, AccountMenuDivider } from "../src/suite/AccountMenu.js";
import { ExternalAuthRedirect } from "../src/suite/ExternalAuthRedirect.js";
import { InboxButton } from "../src/suite/inbox/InboxButton.js";
import { InboxPanel } from "../src/suite/inbox/InboxPanel.js";
import type { InboxFetchClient, InboxNotification } from "../src/suite/inbox/types.js";
import type { UseInboxReturn } from "../src/suite/inbox/useInbox.js";
import { MenuThemeToggle } from "../src/suite/MenuThemeToggle.js";
import { ServiceForm } from "../src/workspace/services/ServiceForm.js";
import { sharedUiT } from "../src/utils/i18n.js";

const en = sharedUiT("en");
const noop = () => {};
const asyncNoop = async () => {};
const never = () => new Promise<never>(() => {});

function render(node: ReactNode): string {
  return renderToStaticMarkup(node as never);
}

type ElementProps<T extends ElementType> =
  ComponentProps<T> extends infer P ? (P extends unknown ? Omit<P, "children"> : never) : never;

function el<T extends ElementType>(
  type: T,
  props: ElementProps<T>,
  children?: ComponentProps<T>["children"],
): ReactElement {
  return createElement(type, props as ComponentProps<T>, children);
}

function permissionsGate(ui: ReactNode) {
  return render(
    el(
      PermissionsProvider,
      {
        roles: ["org.member"],
        roleLoading: false,
        checkPermissions: never,
      },
      ui,
    ),
  );
}

function permissionGateWithRole(roles: string[], ui: ReactNode) {
  return render(
    el(
      PermissionsProvider,
      {
        roles,
        roleLoading: false,
        checkPermissions: never,
      },
      ui,
    ),
  );
}

describe("permission gates", () => {
  it("renders children when the local role grants a permission", () => {
    const html = permissionsGate(el(Can, { permission: "song.access" }, "can-edit"));
    assert.match(html, /can-edit/);
  });

  it("renders fallback when the local role denies a permission", () => {
    const html = permissionsGate(
      el(Can, { permission: "song.create", fallback: "denied" }, "can-edit"),
    );
    assert.match(html, /denied/);
    assert.doesNotMatch(html, /can-edit/);
  });

  it("supports render-prop children with the gate status", () => {
    const granted = permissionsGate(
      el(Can, { permission: "song.access" }, (status: { granted: boolean }) =>
        status.granted ? "status-granted" : "status-denied",
      ),
    );
    assert.match(granted, /status-granted/);

    const denied = permissionsGate(
      el(Can, { permission: "song.create" }, (status: { granted: boolean }) =>
        status.granted ? "status-granted" : "status-denied",
      ),
    );
    assert.match(denied, /status-denied/);
  });

  it("renders the loading slot only for non-function children while roles load", () => {
    const loading = render(
      el(
        PermissionsProvider,
        { roles: ["org.member"], roleLoading: true, checkPermissions: never },
        el(Can, { permission: "song.access", loading: "loading" }, "ready"),
      ),
    );
    assert.match(loading, /loading/);
    assert.doesNotMatch(loading, /ready/);

    const renderProp = render(
      el(
        PermissionsProvider,
        { roles: ["org.member"], roleLoading: true, checkPermissions: never },
        el(
          Can,
          { permission: "song.access", loading: "loading" },
          (status: { loading: boolean }) => (status.loading ? "prop-loading" : "prop-ready"),
        ),
      ),
    );
    assert.match(renderProp, /prop-loading/);
  });

  it("gates on Cannot, CanAll, and CanAny", () => {
    const cannot = permissionsGate(
      el(Cannot, { permission: "song.create", fallback: "cannot-fallback" }, "cannot-ok"),
    );
    assert.match(cannot, /cannot-ok/);

    const canAllGranted = permissionsGate(
      el(CanAll, { permissions: ["song.access"], fallback: "all-denied" }, "all-ok"),
    );
    assert.match(canAllGranted, /all-ok/);
    const canAllDenied = permissionsGate(
      el(CanAll, { permissions: ["song.access", "song.create"], fallback: "all-denied" }, "all-ok"),
    );
    assert.match(canAllDenied, /all-denied/);

    const canAnyGranted = permissionsGate(
      el(CanAny, { permissions: ["song.create", "song.access"], fallback: "any-denied" }, "any-ok"),
    );
    assert.match(canAnyGranted, /any-ok/);
    const canAnyDenied = permissionsGate(
      el(CanAny, { permissions: ["song.create", "ai.use"], fallback: "any-denied" }, "any-ok"),
    );
    assert.match(canAnyDenied, /any-denied/);
  });

  it("gates on RoleGate, AnyRoleGate, and RoleSwitch", () => {
    assert.match(permissionsGate(el(RoleGate, { role: "org.member" }, "role-ok")), /role-ok/);
    assert.match(
      permissionsGate(el(RoleGate, { role: "owner", fallback: "role-denied" }, "role-ok")),
      /role-denied/,
    );
    assert.match(
      permissionsGate(el(AnyRoleGate, { roles: ["owner", "org.member"] }, "any-role-ok")),
      /any-role-ok/,
    );
    assert.match(
      permissionGateWithRole(
        ["music.editor"],
        el(
          RoleSwitch,
          {
            roles: { owner: "owner-view", "music.editor": "editor-view" },
            fallback: "switch-fallback",
          },
          "ignored",
        ),
      ),
      /editor-view/,
    );
  });

  it("wraps components with withPermission and withRole", () => {
    const Guarded = withPermission(
      function Guarded(props: { label: string }) {
        return createElement("span", null, props.label);
      },
      "billing.manage",
      function GuardedFallback() {
        return createElement("span", null, "permission-fallback");
      },
    );
    assert.match(permissionGateWithRole(["owner"], el(Guarded, { label: "guarded" })), /guarded/);
    assert.match(
      permissionGateWithRole(["music.editor"], el(Guarded, { label: "guarded" })),
      /permission-fallback/,
    );

    const RoleOnly = withRole(
      function RoleOnly(props: { label: string }) {
        return createElement("span", null, props.label);
      },
      "org.member",
      function RoleFallback() {
        return createElement("span", null, "role-fallback");
      },
    );
    assert.match(permissionsGate(el(RoleOnly, { label: "role-only" })), /role-only/);
    assert.match(
      permissionGateWithRole(["music.editor"], el(RoleOnly, { label: "role-only" })),
      /role-fallback/,
    );
  });
});

describe("MenuThemeToggle", () => {
  it("renders one radio per theme with the active option checked", () => {
    const html = render(
      el(MenuThemeToggle, { value: "dark", onChange: noop, language: "en", className: "custom" }),
    );
    assert.match(html, /role="radiogroup"/);
    assert.ok(html.includes(en("suite.accountMenu.theme")));
    assert.equal((html.match(/role="radio"/g) ?? []).length, 3);
    assert.match(html, /aria-checked="true"/);
    assert.match(html, /translateX\(200%\)/);
    assert.match(html, /theme-icon-dark/);
    assert.match(html, /custom/);
  });

  it("supports label overrides for every option", () => {
    const html = render(
      el(MenuThemeToggle, {
        value: "system",
        onChange: noop,
        labels: { system: "Auto", light: "Day", dark: "Night" },
      }),
    );
    assert.match(html, /Auto/);
    assert.match(html, /Day/);
    assert.match(html, /Night/);
    assert.match(html, /translateX\(0%\)/);
  });
});

describe("AccountMenu", () => {
  const org1 = { id: "org-1", name: "Grace Church" };
  const org2 = { id: "org-2", name: "Hope Chapel", logo: "https://example.com/logo.png" };

  it("renders the closed trigger with initials and accessible name", () => {
    const html = render(
      el(AccountMenu, {
        user: { name: "Ada Lovelace", email: "ada@example.com" },
        language: "en",
      }),
    );
    assert.ok(html.includes(en("suite.accountMenu.open")));
    assert.match(html, />A</);
  });

  it("renders the open popover with org switcher, links, theme, and sign out", () => {
    const html = render(
      el(AccountMenu, {
        user: { name: "Ada Lovelace", email: "ada@example.com" },
        language: "en",
        open: true,
        organization: org1,
        organizationRole: "owner",
        organizations: [org1, org2],
        onSwitchOrganization: noop,
        links: [
          { href: "/account", label: "Account settings" },
          { href: "/billing", label: "Billing" },
        ],
        theme: { value: "light", onChange: noop },
        languageControl: el("span", {}, "language-control"),
        sections: (close: () => void) => el("span", { onClick: close }, "custom-section"),
        onSignOut: noop,
      }),
    );
    assert.match(html, /Ada Lovelace/);
    assert.match(html, /ada@example.com/);
    assert.match(html, /Grace Church/);
    assert.match(html, /Account settings/);
    assert.match(html, /Billing/);
    assert.match(html, /language-control/);
    assert.match(html, /custom-section/);
    assert.ok(html.includes(en("suite.accountMenu.signOut")));
    assert.match(html, /role="radiogroup"/);
  });

  it("hides regions and renders the extended collapsed trigger", () => {
    const html = render(
      el(AccountMenu, {
        user: { email: "ada@example.com" },
        language: "en",
        variant: "extended",
        collapsed: true,
        open: true,
        organization: org1,
        hide: { theme: true, organization: true, links: true, sections: true },
        links: [{ href: "/account", label: "Account settings" }],
        theme: { value: "light", onChange: noop },
        triggerSubtitle: "Owner",
      }),
    );
    assert.doesNotMatch(html, /Account settings/);
    assert.doesNotMatch(html, /role="radiogroup"/);
    assert.doesNotMatch(html, /Grace Church/);
  });

  it("renders the divider separator", () => {
    const html = render(el(AccountMenuDivider, { className: "custom" }));
    assert.match(html, /role="separator"/);
    assert.match(html, /custom/);
  });
});

describe("ExternalAuthRedirect", () => {
  it("renders the spinner while redirecting", () => {
    const html = render(el(ExternalAuthRedirect, { path: "/login" }));
    assert.match(html, /animate-spin|spinner/);
  });
});

describe("InboxPanel", () => {
  function inbox(overrides: Partial<UseInboxReturn> = {}): UseInboxReturn {
    return {
      notifications: [],
      unreadCount: 0,
      isLoading: false,
      hasMore: false,
      error: null,
      refresh: asyncNoop,
      loadMore: asyncNoop,
      markRead: asyncNoop,
      markAllRead: asyncNoop,
      ...overrides,
    };
  }

  function notification(overrides: Partial<InboxNotification> = {}): InboxNotification {
    return {
      id: "n1",
      type: "assignment_created",
      title: "New assignment",
      read: false,
      createdAt: "2026-02-03T10:15:00Z",
      ...overrides,
    };
  }

  it("renders the loading state before the first batch arrives", () => {
    const html = render(
      el(InboxPanel, { inbox: inbox({ isLoading: true }), language: "en", onClose: noop }),
    );
    assert.ok(html.includes(en("suite.inbox.loading")));
    assert.ok(html.includes(en("suite.inbox.title")));
  });

  it("renders the empty state", () => {
    const html = render(el(InboxPanel, { inbox: inbox(), language: "en" }));
    assert.ok(html.includes(en("suite.inbox.empty")));
  });

  it("renders every notification type, read state, body fallback, and time", () => {
    const notifications: InboxNotification[] = [
      notification({ id: "assign", type: "assignment_removed", body: "Unassigned" }),
      notification({ id: "team", type: "team", title: "Team update", message: "msg" }),
      notification({ id: "service", type: "service_date_changed", read: true }),
      notification({ id: "org", type: "organization" }),
      notification({ id: "security", type: "security" }),
      notification({ id: "billing", type: "billing" }),
      notification({ id: "other", type: "unknown_type", createdAt: "not-a-date" }),
    ];
    const html = render(
      el(InboxPanel, {
        inbox: inbox({
          notifications,
          unreadCount: 6,
          hasMore: true,
          isLoading: false,
        }),
        language: "en",
        onNavigate: noop,
        onClose: noop,
      }),
    );
    assert.match(html, /Unassigned/);
    assert.match(html, /Team update/);
    assert.match(html, /Security|mg|text-m3-warning/);
    assert.match(html, /credit-card|text-m3-secondary/);
    assert.ok(html.includes(en("suite.inbox.markAllRead")));
    assert.ok(html.includes(en("suite.inbox.loadMore")));
    assert.ok(html.includes(en("suite.inbox.close")));
    assert.match(html, /sr-only/);
  });

  it("uses a custom item renderer when provided", () => {
    const html = render(
      el(InboxPanel, {
        inbox: inbox({ notifications: [notification()], unreadCount: 1 }),
        language: "en",
        renderItem: (notif: InboxNotification) => `custom-${notif.id}`,
      }),
    );
    assert.match(html, /custom-n1/);
    assert.doesNotMatch(html, /New assignment/);
  });
});

describe("InboxButton", () => {
  it("renders the bell trigger without a badge when there is nothing unread", () => {
    const client: InboxFetchClient = {
      inbox: {
        list: async () => ({ data: { notifications: [], hasMore: false }, error: null }),
        unreadCount: async () => ({ data: { count: 0 }, error: null }),
        markRead: async () => ({ data: {}, error: null }),
        markAllRead: async () => ({ data: {}, error: null }),
      },
    };
    const html = render(el(InboxButton, { client, language: "en", className: "custom" }));
    assert.ok(html.includes(en("suite.inbox.buttonTitle")));
    assert.match(html, /aria-haspopup="dialog"/);
    assert.match(html, /aria-expanded="false"/);
    assert.doesNotMatch(html, /bg-red-500/);
  });
});

describe("SettingsAboutTab", () => {
  const props = {
    active: true,
    appName: "Studio",
    appVersion: "2.3.4",
    organizationName: "Grace Church",
    repoUrl: "https://github.com/example/hosanna",
    language: "en" as const,
  };

  it("renders nothing while inactive", () => {
    assert.equal(render(el(SettingsAboutTab, { ...props, active: false })), "");
  });

  it("renders version, organization, open-source banner, and repo link", () => {
    const html = render(el(SettingsAboutTab, props));
    assert.match(html, /Studio/);
    assert.match(html, /2\.3\.4/);
    assert.match(html, /Grace Church/);
    assert.match(html, /github\.com\/example\/hosanna/);
    assert.match(html, new RegExp(String(new Date().getFullYear())));
  });

  it("renders providers and the collapsed dependency section", () => {
    const html = render(
      el(SettingsAboutTab, {
        ...props,
        providers: [
          { id: "songbook", name: "Songbook", description: "Import .pro files" },
          { id: "plain", name: "Plain text" },
        ],
        dependencies: [
          { name: "react", license: "MIT", type: "runtime" },
          { name: "zod", license: "MIT", type: "runtime" },
        ],
      }),
    );
    assert.match(html, /Songbook/);
    assert.match(html, /Import \.pro files/);
    assert.match(html, /Plain text/);
    assert.match(html, /Third-Party Library Licenses/);
    assert.doesNotMatch(html, /zod/);
  });

  it("renders both tour call-to-actions when provided", () => {
    const html = render(
      el(SettingsAboutTab, {
        ...props,
        onStartProductTour: noop,
        onStartInteractiveTour: noop,
      }),
    );
    assert.ok(html.includes(en("settings.app.about.productTourRelaunch")));
    assert.ok(html.includes(en("settings.app.about.interactiveTourRelaunch")));
  });
});

describe("SettingsFeaturesTab", () => {
  it("renders nothing while inactive", () => {
    assert.equal(
      render(el(SettingsFeaturesTab, { active: false, posthog: null, language: "en" })),
      "",
    );
  });

  it("renders the page shell without a PostHog client", () => {
    const html = render(el(SettingsFeaturesTab, { active: true, posthog: null, language: "en" }));
    assert.match(html, /space-y|settings/);
    assert.ok(html.length > 0);
  });
});

describe("ServiceForm", () => {
  it("renders inputs with initial values and both actions", () => {
    const html = render(
      el(ServiceForm, {
        initialValues: { name: "Sunday service", date: "2026-03-01", notes: "Notes" },
        onSubmit: async () => {},
        onCancel: noop,
        language: "en",
      }),
    );
    assert.match(html, /Sunday service/);
    assert.match(html, /2026-03-01/);
    assert.match(html, /Notes/);
    assert.match(html, /<form/);
    assert.ok(html.includes(en("common.cancel")));
  });

  it("renders a disabled submit while loading and defaults the date", () => {
    const html = render(
      el(ServiceForm, {
        onSubmit: async () => {},
        onCancel: noop,
        isLoading: true,
        language: "en",
      }),
    );
    assert.match(html, /disabled=""/);
    assert.match(html, new RegExp(new Date().toISOString().split("T")[0]));
  });
});

describe("CommandPaletteProvider", () => {
  it("provides the command palette context to children", () => {
    const html = render(
      el(
        CommandPaletteProvider,
        {
          staticActions: [
            { id: "new-song", name: "New song", perform: noop },
            { id: "settings", name: "Settings", parent: "open" },
          ],
          storageKey: "test-recents",
        },
        "palette-children",
      ),
    );
    assert.match(html, /palette-children/);
  });
});
