// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as ui from "../src/index.js";
import * as commandPalette from "../src/command-palette/index.js";
import * as hooks from "../src/hooks/index.js";
import * as icons from "../src/icons/index.js";
import * as permissions from "../src/permissions/index.js";
import * as primitives from "../src/primitives/index.js";
import * as suite from "../src/suite/index.js";
import * as utils from "../src/utils/index.js";
import * as workspace from "../src/workspace/index.js";

describe("@hosanna/ui package exports", () => {
  it("keeps root barrel exports intact across all modules", () => {
    const expectedRootKeys = [
      // utils
      "activateOnKey",
      "getAvatarGradient",
      "getInitials",
      "compressImage",
      "cn",
      "sharedUiT",
      "sharedUiTc",
      "clamp",
      "createSpring",
      "prefersReducedMotion",
      "springPresets",
      "stepSpring",
      "tuneSpring",
      // hooks
      "useFocusTrap",
      "useMarqueeSelection",
      "useOnline",
      "usePersonalSettings",
      "usePresence",
      // icons
      "AppleIcon",
      "DiscordIcon",
      "GitHubIcon",
      "GoogleIcon",
      "MicrosoftIcon",
      // primitives
      "Badge",
      "Button",
      "CheckboxList",
      "ConfirmDialog",
      "ContextMenuItem",
      "ContextMenuLabel",
      "ContextMenuSeparator",
      "ContextMenuSurface",
      "EmptyState",
      "FileDrop",
      "GoogleTextField",
      "HoldButton",
      "Input",
      "LoadingBar",
      "MarqueeSelectionBox",
      "Modal",
      "PageHeader",
      "Spinner",
      "SpringDropdown",
      "SpringInput",
      "Surface",
      "Tabs",
      "ToastContainer",
      // command-palette
      "CommandPalette",
      "CommandPaletteTrigger",
      "CommandPaletteProvider",
      "useCommandPalette",
      // permissions
      "AnyRoleGate",
      "Can",
      "CanAll",
      "CanAny",
      "Cannot",
      "PermissionsProvider",
      "RoleGate",
      "RoleSwitch",
      "checkPermissionAnyLocally",
      "checkPermissionsLocally",
      "clearPermissionCache",
      "groupPermissions",
      "preloadPermissionsForRole",
      "useActiveRole",
      "useAnyRole",
      "useCan",
      "useCanAll",
      "useCanAny",
      "useCannot",
      "usePermissionValue",
      "usePermissionsContext",
      "usePreloadPermissions",
      "useRole",
      "withPermission",
      "withRole",
      // suite
      "AccountMenu",
      "AccountMenuDivider",
      "AppSwitcher",
      "ExternalAuthRedirect",
      "InboxButton",
      "InboxPanel",
      "inboxBadgeLabel",
      "useInbox",
      "MenuThemeToggle",
      "NotificationChatBox",
      "SuiteAppIcon",
      "loadSuiteApps",
      "peekSuiteAppsCache",
      "resetSuiteAppsCacheForTests",
      "localizeSuiteApp",
      "localizeSuiteApps",
      "resolveSuiteAppLabel",
      // workspace
      "BatchActionFloatingBar",
      "DurationField",
      "durationInputToSeconds",
      "formatHumanDuration",
      "secondsToDurationInput",
      "ServiceGridCard",
      "ServiceTableRow",
      "ServiceForm",
      "AnnouncementModal",
      "CustomModal",
      "MessageModal",
      "ScriptureModal",
      "WelcomeModal",
      "SyncStatusBadge",
      "WorkspaceAddressBar",
      "WorkspaceFrame",
      "WorkspaceHeader",
      "WorkspaceMain",
      "WorkspaceNavItem",
      "WorkspaceSidebar",
      "WorkspaceSurface",
    ];

    for (const key of expectedRootKeys) {
      assert.ok(key in ui, `Missing root export: ${key}`);
    }
  });

  it("exposes cohesive subpath barrels", () => {
    assert.ok("Button" in primitives);
    assert.ok("usePresence" in hooks);
    assert.ok("cn" in utils);
    assert.ok("GoogleIcon" in icons);
    assert.ok("CommandPalette" in commandPalette);
    assert.ok("PermissionsProvider" in permissions);
    assert.ok("AccountMenu" in suite);
    assert.ok("WorkspaceFrame" in workspace);
  });
});
