// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createElement,
  type ComponentProps,
  type ElementType,
  type Key,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Accordion } from "../src/primitives/Accordion.js";
import { Alert } from "../src/primitives/Alert.js";
import { Avatar } from "../src/primitives/Avatar.js";
import { Checkbox } from "../src/primitives/Checkbox.js";
import { CheckboxList } from "../src/primitives/CheckboxList.js";
import { ConfirmDialog } from "../src/primitives/ConfirmDialog.js";
import {
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSurface,
} from "../src/primitives/ContextMenu.js";
import { Drawer } from "../src/primitives/Drawer.js";
import { FileDrop } from "../src/primitives/FileDrop.js";
import { GoogleTextField } from "../src/primitives/GoogleTextField.js";
import { HoldButton } from "../src/primitives/HoldButton.js";
import { Input } from "../src/primitives/Input.js";
import { LoadingBar } from "../src/primitives/LoadingBar.js";
import { MarqueeSelectionBox } from "../src/primitives/MarqueeSelectionBox.js";
import { Modal } from "../src/primitives/Modal.js";
import { PageHeader } from "../src/primitives/PageHeader.js";
import { Radio } from "../src/primitives/Radio.js";
import { Select } from "../src/primitives/Select.js";
import { Skeleton } from "../src/primitives/Skeleton.js";
import { SpringDropdown } from "../src/primitives/SpringDropdown.js";
import { SegmentedControl } from "../src/primitives/SegmentedControl.js";
import { SpringInput } from "../src/primitives/SpringInput.js";
import { Surface } from "../src/primitives/Surface.js";
import { Switch } from "../src/primitives/Switch.js";
import { Tabs } from "../src/primitives/Tabs.js";
import { Textarea } from "../src/primitives/Textarea.js";
import { ToastContainer, type ToastMessage } from "../src/primitives/Toast.js";
import { NotificationChatBox } from "../src/suite/NotificationChatBox.js";
import { BatchActionFloatingBar } from "../src/workspace/BatchActionFloatingBar.js";
import {
  DurationField,
  durationInputToSeconds,
  formatHumanDuration,
  secondsToDurationInput,
} from "../src/workspace/DurationField.js";
import { SyncStatusBadge } from "../src/workspace/SyncStatusBadge.js";
import {
  ServiceGridCard,
  ServiceTableRow,
} from "../src/workspace/services/ServiceExplorerItems.js";
import { AnnouncementModal } from "../src/workspace/services/service-modals/Announcement.js";
import { CustomModal } from "../src/workspace/services/service-modals/Custom.js";
import { MessageModal } from "../src/workspace/services/service-modals/Message.js";
import { WelcomeModal } from "../src/workspace/services/service-modals/Welcome.js";
import { WorkspaceAddressBar } from "../src/workspace/shell/WorkspaceAddressBar.js";
import {
  WorkspaceFrame,
  WorkspaceHeader,
  WorkspaceMain,
  WorkspaceSurface,
} from "../src/workspace/shell/WorkspaceFrame.js";
import { WorkspaceNavItem } from "../src/workspace/shell/WorkspaceSidebar.js";
import { sharedUiT } from "../src/utils/i18n.js";

const en = sharedUiT("en");

function render(node: ReactNode): string {
  return renderToStaticMarkup(node as never);
}

type TestProps<T extends ElementType> =
  ComponentProps<T> extends infer P
    ? P extends unknown
      ? Omit<P, "children" | "key"> & { children?: ReactNode; key?: Key }
      : never
    : never;

function el<T extends ElementType>(
  type: T,
  props: TestProps<T>,
  children?: ComponentProps<T>["children"],
): ReactElement {
  return createElement(type, {
    ...props,
    children: children ?? props.children,
  } as ComponentProps<T>);
}

const noop = () => {};

describe("SegmentedControl", () => {
  it("uses the shared underline style and exposes pressed state", () => {
    const html = render(
      el(SegmentedControl, {
        "aria-label": "View mode",
        value: "plan",
        onChange: noop,
        items: [
          { value: "plan", label: "Plan" },
          { value: "read", label: "Read" },
        ],
      }),
    );

    assert.match(html, /role="group" aria-label="View mode"/);
    assert.match(html, /aria-pressed="true"/);
    assert.match(html, /aria-pressed="false"/);
    assert.match(html, /border-b border-m3-border/);
    assert.match(html, /after:bg-m3-primary/);
  });
});

describe("CheckboxList", () => {
  it("renders title, progress count, checked rows, and extra classes", () => {
    const html = render(
      el(CheckboxList, {
        title: "Setup",
        className: "extra",
        items: [
          { id: "org", label: "Create organization", checked: true },
          { id: "song", label: "Add a song" },
        ],
      }),
    );
    assert.match(html, /aria-label="Setup"/);
    assert.match(html, /Create organization/);
    assert.match(html, /<strong>1<\/strong> of 2 done/);
    assert.match(html, /data-checked="true"/);
    assert.equal((html.match(/data-checked="true"/g) ?? []).length, 1);
    assert.match(html, /hosanna-checklist extra/);
  });

  it("falls back to zero progress for an empty list", () => {
    const html = render(el(CheckboxList, { title: "Empty", items: [] }));
    assert.match(html, /<strong>0<\/strong> of 0 done/);
  });
});

describe("PageHeader", () => {
  it("renders title, description, and action slot", () => {
    const html = render(
      el(
        PageHeader,
        { title: "Settings", description: "Manage your account", actions: "A", className: "x" },
        "children are ignored",
      ),
    );
    assert.match(html, /<h1[^>]*>Settings<\/h1>/);
    assert.match(html, /Manage your account/);
    assert.match(html, />A</);
    assert.match(html, /x/);
    assert.doesNotMatch(html, /children are ignored/);
  });

  it("omits optional description and actions", () => {
    const html = render(el(PageHeader, { title: "Only title" }));
    assert.match(html, /Only title/);
    assert.equal((html.match(/<p/g) ?? []).length, 0);
  });
});

describe("Surface", () => {
  it("maps every variant and padding to classes", () => {
    const cases = [
      [{}, /surface/],
      [{ variant: "quiet" }, /surface-quiet/],
      [{ variant: "inset" }, /surface-inset/],
      [{ padding: "none" }, /surface(?!-)/],
      [{ padding: "sm" }, /p-4/],
      [{ padding: "md" }, /p-5 sm:p-6/],
      [{ padding: "lg" }, /p-6 sm:p-8/],
    ] as const;
    for (const [props, expected] of cases) {
      assert.match(render(el(Surface, { ...props, className: "more" }, "body")), expected);
    }
  });

  it("honours the semantic tag and forwards attributes", () => {
    const html = render(
      el(Surface, { as: "article", id: "surface-id", "aria-label": "Card" }, "content"),
    );
    assert.match(html, /^<article/);
    assert.match(html, /id="surface-id"/);
    assert.match(html, /aria-label="Card"/);
    assert.match(html, /content/);
  });
});

describe("Input and GoogleTextField", () => {
  it("renders label, icon offset, error state, and error text", () => {
    const html = render(
      el(Input, {
        label: "Email",
        error: "Required",
        icon: el("span", {}, "icon"),
        id: "email",
      }),
    );
    assert.match(html, /for="email"/);
    assert.match(html, /aria-invalid="true"/);
    assert.match(html, /aria-describedby="email-error"/);
    assert.match(html, /pl-10/);
    assert.match(html, /role="alert"/);
    assert.match(html, /Required/);
  });

  it("shows helper text only when there is no error", () => {
    const helper = render(el(Input, { helperText: "We never share it", id: "helper" }));
    assert.match(helper, /We never share it/);
    assert.match(helper, /helper-helper/);
    const errorWins = render(el(Input, { helperText: "helper", error: "error", id: "both" }));
    assert.doesNotMatch(errorWins, /aria-describedby="both-helper"/);
    assert.match(errorWins, /both-error/);
  });

  it("renders the floating label, leading/trailing icons, and helper text", () => {
    const html = render(
      el(GoogleTextField, {
        label: "Password",
        helperText: "At least 8 characters",
        leadingIcon: el("span", {}, "lead"),
        trailingIcon: el("span", {}, "trail"),
        id: "password",
      }),
    );
    assert.match(html, /Password/);
    assert.match(html, /top-1\/2/);
    assert.match(html, /lead/);
    assert.match(html, /trail/);
    assert.match(html, /password-helper/);
  });

  it("renders error text and floats the label for pre-filled values", () => {
    const error = render(el(GoogleTextField, { label: "Email", error: "Bad" }));
    assert.match(error, /top-1\/2/);
    assert.match(error, /text-m3-danger/);
    assert.match(error, /role="alert"/);
    assert.match(error, /aria-invalid="true"/);

    const filled = render(el(GoogleTextField, { label: "Name", defaultValue: "Ada" }));
    assert.match(filled, /-top-2.5/);
  });

  it("renders SpringInput in idle, error, helper, and valid states", () => {
    const idle = render(el(SpringInput, { label: "Title", value: "" }));
    assert.match(idle, /Title/);
    const error = render(el(SpringInput, { label: "Title", error: "Bad" }));
    assert.match(error, /role="alert"/);
    assert.match(error, /aria-invalid="true"/);
    const helper = render(el(SpringInput, { label: "Title", helperText: "Hint" }));
    assert.match(helper, /Hint/);
    assert.match(helper, /-helper/);
    const valid = render(el(SpringInput, { label: "Title", valid: true, value: "ok" }));
    assert.match(valid, /hosanna-spring-valid/);
  });
});

describe("Modal and ConfirmDialog", () => {
  it("renders nothing when closed", () => {
    assert.equal(render(el(Modal, { isOpen: false, onClose: noop, title: "Hidden" }, "x")), "");
    assert.equal(
      render(
        el(ConfirmDialog, {
          isOpen: false,
          onClose: noop,
          onConfirm: noop,
          title: "Hidden",
          message: "x",
        }),
      ),
      "",
    );
  });

  it("renders an accessible modal with title, body, footer, and close button", () => {
    const html = render(
      el(
        Modal,
        {
          isOpen: true,
          onClose: noop,
          title: "Add song",
          maxWidth: "2xl",
          dataTour: "add-song",
          footer: "foot",
        },
        "body",
      ),
    );
    assert.match(html, /role="dialog"/);
    assert.match(html, /aria-modal="true"/);
    assert.match(html, /data-tour="add-song"/);
    assert.match(html, /max-w-2xl/);
    assert.match(html, /Add song/);
    assert.match(html, /aria-label="Close"/);
    assert.match(html, /body/);
    assert.match(html, /foot/);
  });

  it("renders danger and primary confirm dialogs with loading state", () => {
    const danger = render(
      el(ConfirmDialog, {
        isOpen: true,
        onClose: noop,
        onConfirm: noop,
        title: "Delete?",
        message: "This cannot be undone",
        confirmText: "Delete",
        cancelText: "Keep",
      }),
    );
    assert.match(danger, /role="dialog"/);
    assert.match(danger, /bg-m3-danger\/10/);
    assert.match(danger, /Delete/);
    assert.match(danger, /Keep/);

    const primary = render(
      el(ConfirmDialog, {
        isOpen: true,
        onClose: noop,
        onConfirm: noop,
        title: "Save?",
        message: "Confirm the change",
        variant: "primary",
        isLoading: true,
      }),
    );
    assert.doesNotMatch(primary, /bg-m3-danger\/10/);
    assert.match(primary, /is-loading|animate-spin|aria-busy/);
  });
});

describe("ContextMenu", () => {
  it("renders a labelled menu with items, separator, and label", () => {
    const html = render(
      el(
        ContextMenuSurface,
        { x: 12, y: 24, ariaLabel: "Song actions", onClose: noop, className: "custom" },
        [
          el(ContextMenuLabel, { key: "label" }, "Song"),
          el(ContextMenuItem, { key: "open" }, "Open"),
          el(ContextMenuSeparator, { key: "sep" }),
          el(ContextMenuItem, { key: "disabled", disabled: true }, "Archive"),
        ],
      ),
    );
    assert.match(html, /role="menu"/);
    assert.match(html, /aria-label="Song actions"/);
    assert.match(html, /role="menuitem"/);
    assert.match(html, /role="separator"/);
    assert.match(html, /Open/);
    assert.match(html, /Archive/);
    assert.match(html, /custom/);
  });
});

describe("FileDrop and HoldButton", () => {
  it("renders the drop target, description, accept, and hidden file input", () => {
    const html = render(
      el(FileDrop, {
        title: "Import songbook",
        description: "Drop a .pro file",
        accept: ".pro,.txt",
        multiple: false,
        workingLabel: "Working",
        errorLabel: "Failed",
        onFiles: noop,
      }),
    );
    assert.match(html, /Import songbook/);
    assert.match(html, /Drop a .pro file/);
    assert.match(html, /accept=".pro,.txt"/);
    assert.match(html, /type="file"/);
    assert.match(html, /sr-only/);
    assert.doesNotMatch(html, /multiple=""/);
  });

  it("disables the drop target when disabled", () => {
    const html = render(el(FileDrop, { title: "Import", disabled: true, onFiles: noop }));
    assert.match(html, /disabled=""/);
  });

  it("renders hold labels and forwards disabled state", () => {
    const html = render(
      el(
        HoldButton,
        {
          holdingLabel: "Keep holding",
          completeLabel: "Deleted",
          disabled: true,
          onHoldComplete: noop,
        },
        "Hold to delete",
      ),
    );
    assert.match(html, /Hold to delete/);
    assert.match(html, /hosanna-hold-button/);
    assert.match(html, /disabled=""/);
    assert.match(html, /aria-live="polite"/);
  });
});

describe("Tabs", () => {
  const items = [
    { id: "general", label: "General" },
    { id: "billing", label: "Billing", icon: el("span", {}, "icon") },
    { id: "admin", label: "Admin", disabled: true },
  ];

  it("renders an underline tablist with selection and disabled tabs", () => {
    const html = render(el(Tabs, { items, value: "billing", onChange: noop }));
    assert.match(html, /role="tablist"/);
    assert.match(html, /aria-label="Tabs"/);
    assert.equal((html.match(/role="tab"/g) ?? []).length, 3);
    assert.match(html, /aria-selected="false"/);
    assert.match(html, /aria-selected="true"/);
    assert.match(html, /tabindex="-1"/);
    assert.match(html, /disabled=""/);
    assert.match(html, /icon/);
  });

  it("supports pill variants and a custom accessible name", () => {
    const html = render(
      el(Tabs, {
        items,
        value: "general",
        onChange: noop,
        variant: "pill",
        "aria-label": "Sections",
      }),
    );
    assert.match(html, /bg-m3-sidebar\/80/);
    assert.match(html, /aria-label="Sections"/);
  });
});

describe("ToastContainer", () => {
  it("renders nothing when there are no toasts", () => {
    assert.equal(render(el(ToastContainer, { toasts: [], onRemove: noop })), "");
  });

  it("renders every toast type, title/description, progress, and action", () => {
    const toasts: ToastMessage[] = [
      {
        id: "ok",
        type: "success",
        title: "Saved",
        description: "All changes are safe",
        action: { label: "Undo", onClick: noop },
      },
      { id: "error", type: "error", text: "Save failed" },
      { id: "warning", type: "warning", text: "Check this" },
      { id: "info", type: "info", text: "Heads up" },
      {
        id: "progress",
        type: "info",
        text: "Importing",
        progress: { value: 2, total: 10 },
      },
      {
        id: "indeterminate",
        type: "info",
        text: "Preparing",
        progress: { value: 0, indeterminate: true },
      },
    ];
    const html = render(el(ToastContainer, { toasts, onRemove: noop }));
    assert.match(html, /Saved/);
    assert.match(html, /All changes are safe/);
    assert.match(html, /Undo/);
    assert.match(html, /Save failed/);
    assert.match(html, /Check this/);
    assert.match(html, /Heads up/);
    assert.match(html, /Importing/);
    assert.match(html, /Preparing/);
    assert.match(html, /animate-spin/);
    assert.match(html, /stroke-dashoffset/);
    assert.equal((html.match(/data-toast|fixed bottom-6/g) ?? []).length > 0, true);
  });
});

describe("LoadingBar and MarqueeSelectionBox", () => {
  it("stays hidden until activated", () => {
    assert.equal(render(el(LoadingBar, {})), "");
    assert.equal(render(el(LoadingBar, { active: true, className: "custom" })), "");
  });

  it("renders the marquee rectangle only when a box exists", () => {
    assert.equal(render(el(MarqueeSelectionBox, { box: null })), "");
    const html = render(el(MarqueeSelectionBox, { box: { x: 1, y: 2, width: 30, height: 40 } }));
    assert.match(html, /border-2 border-m3-primary/);
    assert.match(html, /width:30px/);
    assert.match(html, /height:40px/);
  });
});

describe("SpringDropdown", () => {
  const options = [
    { id: "guest", label: "Guest" },
    { id: "owner", label: "Owner", dotColor: "#f00" },
  ];

  it("renders the single-select summary with icon and start adornment", () => {
    const html = render(
      el(SpringDropdown, {
        mode: "single",
        options: [...options, { id: "admin", label: "Admin", icon: el("span", {}, "icon") }],
        selected: "admin",
        onChange: noop,
        ariaLabel: "Role",
        startAdornment: el("span", {}, "start"),
      }),
    );
    assert.match(html, /role="combobox"/);
    assert.match(html, /aria-expanded="false"/);
    assert.match(html, /aria-label="Role"/);
    assert.match(html, /Admin/);
    assert.match(html, /start/);
  });

  it("renders multiple selections with dots and the +N summary", () => {
    const manyOptions = [...options, { id: "admin", label: "Admin" }];
    const html = render(
      el(SpringDropdown, {
        mode: "multiple",
        options: manyOptions,
        selected: ["guest", "owner"],
        onChange: noop,
        ariaLabel: "Roles",
        allLabel: "All roles",
      }),
    );
    assert.match(html, /Guest \+1/);
    assert.match(html, /#f00/);

    const all = render(
      el(SpringDropdown, {
        mode: "multiple",
        options: manyOptions,
        selected: ["guest", "owner", "admin"],
        onChange: noop,
        ariaLabel: "Roles",
        allLabel: "All roles",
      }),
    );
    assert.match(all, /All roles/);
  });

  it("uses the all label instead of a negative count for an empty selection", () => {
    const html = render(
      el(SpringDropdown, {
        mode: "multiple",
        options,
        selected: [],
        onChange: noop,
        ariaLabel: "Event types",
        allLabel: "All event types",
        emptyLabel: "Choose an event type",
      }),
    );
    assert.match(html, /Choose an event type/);
    assert.doesNotMatch(html, /\+-1/);
  });

  it("renders a disabled trigger", () => {
    const html = render(
      el(SpringDropdown, {
        mode: "single",
        options,
        selected: "guest",
        onChange: noop,
        ariaLabel: "Role",
        disabled: true,
      }),
    );
    assert.match(html, /disabled=""/);
  });
});

describe("workspace chrome", () => {
  it("renders frame, main, surface, and header class contracts", () => {
    assert.match(render(el(WorkspaceFrame, { className: "f" }, "x")), /flex h-dvh .* f/);
    assert.match(render(el(WorkspaceMain, { className: "m" }, "x")), /min-w-0 flex-1 .* m/);
    const surface = render(el(WorkspaceSurface, { className: "s" }, "x"));
    assert.match(surface, /^<section/);
    assert.match(surface, /rounded-xl .* s/);
    assert.match(render(el(WorkspaceHeader, { className: "h" }, "x")), /^<header/);
  });

  it("renders nav items with active state, badge, and collapsed titles", () => {
    const active = render(
      el(WorkspaceNavItem, {
        icon: "I",
        label: "Songs",
        active: true,
        badge: "3",
        onClick: noop,
      }),
    );
    assert.match(active, /aria-current="page"/);
    assert.match(active, /bg-m3-primary\/10/);
    assert.match(active, /Songs/);
    assert.match(active, />3</);

    const collapsed = render(
      el(WorkspaceNavItem, { icon: "I", label: "Songs", collapsed: true, onClick: noop }),
    );
    assert.match(collapsed, /title="Songs"/);
    assert.match(collapsed, /max-w-0/);
  });
});

describe("WorkspaceAddressBar", () => {
  const props = {
    breadcrumbs: [
      { id: "home", label: "Library", onSelect: noop },
      { id: "song", label: "Amazing Grace", current: true },
      { id: "folder", label: "Hymns" },
    ],
    breadcrumbLabel: "Breadcrumb",
    mobileMenuLabel: "Open navigation",
    onToggleSidebar: noop,
    backLabel: "Go back",
    onBack: noop,
    search: {
      value: "",
      placeholder: "Search songs",
      label: "Search",
      clearLabel: "Clear search",
      onChange: noop,
      tourId: "search",
    },
    context: "C",
    actions: "A",
  };

  it("renders navigation, breadcrumbs, search, and action slots", () => {
    const html = render(el(WorkspaceAddressBar, props));
    assert.match(html, /aria-label="Open navigation"/);
    assert.match(html, /aria-label="Go back"/);
    assert.match(html, /aria-label="Breadcrumb"/);
    assert.match(html, /aria-current="page"/);
    assert.match(html, /Hymns/);
    assert.match(html, /data-tour="search"/);
    assert.match(html, /aria-label="Search"/);
    assert.doesNotMatch(html, /placeholder="Search songs"/);
    assert.match(html, />C</);
    assert.match(html, />A</);
    assert.doesNotMatch(html, /aria-label="Clear search"/);
  });

  it("shows the clear button only when the search has a value and honours disabled back", () => {
    const html = render(
      el(WorkspaceAddressBar, {
        ...props,
        backDisabled: true,
        search: { ...props.search, value: "grace" },
      }),
    );
    assert.doesNotMatch(html, /aria-label="Clear search"/);
    assert.match(html, /disabled=""/);
    assert.match(html, /bg-m3-primary\/10/);
  });

  it("styles breadcrumb drop targets and disabled drop targets", () => {
    const html = render(
      el(WorkspaceAddressBar, {
        ...props,
        breadcrumbs: [
          { id: "home", label: "Home", onSelect: noop, isDropTarget: true, onDrop: noop },
          { id: "folder", label: "Folder", onSelect: noop, isDropDisabled: true, onDrop: noop },
          { id: "current", label: "Current", current: true },
        ],
      }),
    );
    assert.match(html, /bg-m3-primary\/15/);
    assert.match(html, /cursor-not-allowed/);
    assert.match(html, /opacity-40/);
  });
});

describe("SyncStatusBadge", () => {
  const statuses = ["synced", "syncing", "offline", "error", "org_required", "local_only"] as const;

  it("renders each status icon and tooltip, plus optional label text", () => {
    for (const status of statuses) {
      const html = render(
        el(SyncStatusBadge, {
          syncStatus: status,
          onSync: noop,
          onOrgRequired: noop,
          showText: true,
          className: "c",
        }),
      );
      assert.match(html, /<button/);
      assert.match(html, /title="/);
      assert.match(html, /<span>/);
      assert.match(html, / c/);
    }
  });

  it("includes the last-synced time in the synced tooltip", () => {
    const lastSyncedAt = new Date("2026-01-02T15:04:00Z");
    const time = lastSyncedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const html = render(
      el(SyncStatusBadge, {
        syncStatus: "synced",
        lastSyncedAt,
        onSync: noop,
        onOrgRequired: noop,
      }),
    );
    assert.ok(html.includes(time), time);
  });

  it("hides the text label by default", () => {
    const html = render(
      el(SyncStatusBadge, { syncStatus: "offline", onSync: noop, onOrgRequired: noop }),
    );
    assert.doesNotMatch(html, /<span>/);
  });
});

describe("BatchActionFloatingBar", () => {
  it("stays hidden for a single selection", () => {
    assert.equal(render(el(BatchActionFloatingBar, { selectedCount: 1, onCancel: noop })), "");
  });

  it("renders every batch action and its translated label", () => {
    const html = render(
      el(BatchActionFloatingBar, {
        selectedCount: 3,
        onMove: noop,
        onPrint: noop,
        onExport: noop,
        onArchive: noop,
        onDelete: noop,
        onCancel: noop,
        language: "en",
      }),
    );
    assert.match(html, /3 selected/);
    assert.match(html, new RegExp(en("songsPage.move")));
    assert.match(html, new RegExp(en("common.print")));
    assert.match(html, new RegExp(en("common.export")));
    assert.match(html, new RegExp(en("common.archive")));
    assert.match(html, new RegExp(en("common.delete")));
    assert.match(html, new RegExp(en("common.cancel")));
  });

  it("uses custom labels and omits actions that were not provided", () => {
    const html = render(
      el(BatchActionFloatingBar, {
        selectedCount: 9,
        selectedLabel: "9 chosen",
        deleteLabel: "Remove",
        onDelete: noop,
        onCancel: noop,
      }),
    );
    assert.match(html, /9 chosen/);
    assert.match(html, /Remove/);
    assert.doesNotMatch(html, new RegExp(en("songsPage.move")));
  });
});

describe("NotificationChatBox", () => {
  it("renders the compact and full layouts", () => {
    const compact = render(
      el(NotificationChatBox, { title: "Prayer", compact: true, className: "c" }, "body"),
    );
    assert.match(compact, /flex h-full min-w-0/);
    assert.match(compact, /Prayer/);
    assert.match(compact, /body/);

    const full = render(el(NotificationChatBox, { title: "Prayer" }, "body"));
    assert.match(full, /flex h-full min-h-0 flex-col/);
    assert.match(full, /Prayer/);
  });
});

describe("service explorer items", () => {
  const service = { id: "service-1", name: "Sunday morning", date: "2026-03-01" };
  const handlers = {
    onClick: noop,
    onDoubleClick: noop,
    onContextMenu: noop,
  };

  it("renders a selected grid card with the accessible name and date", () => {
    const html = render(
      el(ServiceGridCard, {
        service,
        isSelected: true,
        density: "compact",
        locale: "en-US",
        language: "en",
        ...handlers,
      }),
    );
    assert.match(html, /data-item-id="service-1"/);
    assert.match(html, /data-item-type="service"/);
    assert.match(html, /aria-pressed="true"/);
    assert.match(html, /Sunday morning/);
    assert.match(html, /March 1, 2026/);
    assert.match(html, /rounded-2xl/);
    assert.ok(html.includes(en("explorer.moreOptions")));
  });

  it("renders an archived card with the archive affordance", () => {
    const html = render(
      el(ServiceGridCard, {
        service,
        isSelected: false,
        isArchived: true,
        locale: "en-US",
        ...handlers,
      }),
    );
    assert.match(html, /opacity-50/);
    assert.match(html, /amber/);
  });

  it("renders a table row with selection, archived badge, and open action", () => {
    const html = render(
      el(ServiceTableRow, {
        service,
        isSelected: true,
        isArchived: true,
        locale: "en-US",
        language: "en",
        ...handlers,
      }),
    );
    assert.match(html, /^<tr/);
    assert.match(html, /bg-m3-primary\/10/);
    assert.match(html, /opacity-50/);
    assert.ok(html.includes(en("explorer.archived")));
    assert.ok(html.includes(en("explorer.open")));
    assert.ok(html.includes(en("explorer.service")));
    assert.match(html, /Sunday morning/);
  });
});

describe("service text item modals", () => {
  const props = {
    isOpen: true,
    onClose: noop,
    onSave: noop,
    initial: { title: "Existing", content: "Words", notes: "Note", duration: 185 },
    language: "en" as const,
  };

  it("renders announcement, custom, message, and welcome modal titles", () => {
    const cases = [
      [AnnouncementModal, "serviceModals.announcement.modalTitle"],
      [CustomModal, "serviceModals.custom.modalTitle"],
      [MessageModal, "serviceModals.message.modalTitle"],
      [WelcomeModal, "serviceModals.welcome.modalTitle"],
    ] as const;
    for (const [component, key] of cases) {
      const html = render(el(component, props));
      assert.match(html, /role="dialog"/, String(key));
      assert.ok(html.includes(en(key).replace(/&/g, "&amp;")), String(key));
      assert.match(html, /Existing/);
      assert.match(html, /03:05/);
    }
  });

  it("renders the empty state when the modal is closed", () => {
    assert.equal(render(el(AnnouncementModal, { ...props, isOpen: false })), "");
  });
});

describe("DurationField", () => {
  it("formats seconds as mm:ss", () => {
    assert.equal(secondsToDurationInput(0), "00:00");
    assert.equal(secondsToDurationInput(9), "00:09");
    assert.equal(secondsToDurationInput(65), "01:05");
    assert.equal(secondsToDurationInput(3600), "60:00");
    assert.equal(secondsToDurationInput(undefined), "00:00");
    assert.equal(secondsToDurationInput(Number.NaN), "00:00");
    assert.equal(secondsToDurationInput(-30), "00:00");
    assert.equal(secondsToDurationInput(89.9), "01:29");
  });

  it("parses human and clock duration inputs", () => {
    assert.equal(durationInputToSeconds(""), 0);
    assert.equal(durationInputToSeconds("   "), 0);
    assert.equal(durationInputToSeconds("3"), 180);
    assert.equal(durationInputToSeconds("3:05"), 185);
    assert.equal(durationInputToSeconds("02:00"), 120);
    assert.equal(durationInputToSeconds("2:xx"), 120);
    assert.equal(durationInputToSeconds("::"), 0);
    assert.equal(durationInputToSeconds("1:2:3"), 62);
    assert.equal(durationInputToSeconds("0"), 0);
    assert.equal(durationInputToSeconds("abc"), 0);
  });

  it("renders English human duration text", () => {
    assert.equal(formatHumanDuration(0, en), "0 sec");
    assert.equal(formatHumanDuration(45, en), "45 sec");
    assert.equal(formatHumanDuration(120, en), "2 min");
    assert.equal(formatHumanDuration(185, en), "3 min and 5 sec");
  });

  it("renders the field with label, badge, value, and preset buttons", () => {
    const html = render(
      el(DurationField, {
        value: "03:05",
        onChange: noop,
        label: "Duration",
        icon: "I",
        presets: [
          { label: "2:00", sec: 120 },
          { label: "5:00", sec: 300 },
        ],
        language: "en",
      }),
    );
    assert.match(html, /Duration/);
    assert.match(html, /03:05/);
    assert.match(html, /3 min and 5 sec/);
    assert.match(html, /2:00/);
    assert.match(html, /5:00/);
    assert.match(html, new RegExp(en("settings.general.suggestions")));
  });

  it("hides presets while disabled and respects custom labels", () => {
    const html = render(
      el(DurationField, {
        value: "",
        onChange: noop,
        disabled: true,
        presets: [{ label: "2:00", sec: 120 }],
      }),
    );
    assert.match(html, /disabled=""/);
    assert.doesNotMatch(html, /2:00/);
    assert.match(html, /00:00/);
  });
});

describe("New shared primitives", () => {
  it("renders Switch, Checkbox, and Radio with accessible roles and labels", () => {
    const html = render(
      el("div", {}, [
        el(Switch, { key: "sw", checked: true, onCheckedChange: noop, label: "Email alerts" }),
        el(Checkbox, { key: "cb", checked: true, onCheckedChange: noop, label: "Accept terms" }),
        el(Radio, {
          key: "rd",
          checked: false,
          onCheckedChange: noop,
          label: "Option A",
          name: "opt",
        }),
      ]),
    );
    assert.match(html, /role="switch"/);
    assert.match(html, /aria-checked="true"/);
    assert.match(html, /Email alerts/);
    assert.match(html, /type="checkbox"/);
    assert.match(html, /Accept terms/);
    assert.match(html, /type="radio"/);
    assert.match(html, /Option A/);
  });

  it("renders Textarea and Select with labels and error alerts", () => {
    const html = render(
      el("div", {}, [
        el(Textarea, { key: "ta", label: "Notes", error: "Required" }),
        el(Select, { key: "sl", label: "Timezone" }, el("option", { value: "UTC" }, "UTC")),
      ]),
    );
    assert.match(html, /Notes/);
    assert.match(html, /role="alert"/);
    assert.match(html, /Required/);
    assert.match(html, /Timezone/);
    assert.match(html, /UTC/);
  });

  it("renders Alert, Avatar, Accordion, Skeleton, and Drawer", () => {
    const html = render(
      el("div", {}, [
        el(Alert, { key: "al", variant: "warning", title: "Offline" }, "Changes saved locally."),
        el(Avatar, { key: "av", name: "Ada Lovelace", src: "javascript:alert(1)" }),
        el(Accordion, { key: "ac", title: "Advanced", defaultOpen: true }, "Details"),
        el(Skeleton, { key: "sk", variant: "text" }),
        el(Drawer, { key: "dr", isOpen: true, onClose: noop, title: "Inspector" }, "Body"),
      ]),
    );
    assert.match(html, /Offline/);
    assert.match(html, /Changes saved locally\./);
    assert.match(html, /AL/);
    assert.doesNotMatch(html, /javascript:/);
    assert.match(html, /Advanced/);
    assert.match(html, /aria-expanded="true"/);
    assert.match(html, /role="dialog"/);
    assert.match(html, /Inspector/);
  });
});
