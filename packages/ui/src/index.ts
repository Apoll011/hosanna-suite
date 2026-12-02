// SPDX-License-Identifier: AGPL-3.0-only
/**
 * `@hosanna/ui` — shared primitives + RBAC helpers.
 *
 * Prefer `@hosanna/ui/permissions` when you only need RBAC (gates, hooks, provider).
 * Root remains a convenience barrel for existing app imports.
 */

export { activateOnKey } from "./a11y";
export { getAvatarGradient, getInitials } from "./avatar";
export { compressImage } from "./compressImage";
export {
  AccountMenu,
  AccountMenuDivider,
  type AccountMenuHide,
  type AccountMenuLabels,
  type AccountMenuLink,
  type AccountMenuOrg,
  type AccountMenuProps,
  type AccountMenuTheme,
  type AccountMenuUser,
} from "./AccountMenu";
export {
  AppSwitcher,
  type AppSwitcherApp,
  type AppSwitcherLabels,
  type AppSwitcherProps,
} from "./AppSwitcher";
export { Badge, type BadgeProps } from "./Badge";
export {
  BatchActionFloatingBar,
  type BatchActionFloatingBarProps,
} from "./BatchActionFloatingBar";
export { Button, type ButtonProps } from "./Button";
export { CheckboxList, type CheckboxListItem } from "./CheckboxList";
export { cn, type ClassValue } from "./cn";
export { CommandPalette, CommandPaletteTrigger, type CommandPaletteProps } from "./CommandPalette";
export {
  CommandPaletteProvider,
  useCommandPalette,
  type CommandAction,
} from "./CommandPaletteContext";
export { ConfirmDialog, type ConfirmDialogProps } from "./ConfirmDialog";
export {
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSurface,
  type ContextMenuSurfaceProps,
} from "./ContextMenu";
export {
  DurationField,
  durationInputToSeconds,
  formatHumanDuration,
  secondsToDurationInput,
  type DurationFieldProps,
  type DurationPreset,
} from "./DurationField";
export { EmptyState, type EmptyStateProps } from "./EmptyState";
export { ExternalAuthRedirect } from "./ExternalAuthRedirect";
export { FileDrop, type FileDropProps } from "./FileDrop";
export { GoogleTextField, type GoogleTextFieldProps } from "./GoogleTextField";
export { HoldButton, type HoldButtonProps } from "./HoldButton";
export { AppleIcon, DiscordIcon, GitHubIcon, GoogleIcon, MicrosoftIcon } from "./icons/SocialIcons";
export {
  InboxButton,
  InboxPanel,
  inboxBadgeLabel,
  useInbox,
  type InboxButtonProps,
  type InboxFetchClient,
  type InboxNotification,
  type InboxPanelProps,
  type UseInboxOptions,
  type UseInboxReturn,
} from "./Inbox";
export { Input, type InputProps } from "./Input";
export { LoadingBar, type LoadingBarProps } from "./LoadingBar";
export { MenuThemeToggle, type MenuThemeToggleProps, type MenuThemeValue } from "./MenuThemeToggle";
export { Modal, type ModalProps } from "./Modal";
export {
  clamp,
  createSpring,
  prefersReducedMotion,
  springPresets,
  stepSpring,
  tuneSpring,
  type SpringValue,
} from "./motion";
export { NotificationChatBox, type NotificationChatBoxProps } from "./NotificationChatBox";
export { PageHeader, type PageHeaderProps } from "./PageHeader";
export { Spinner, type SpinnerProps } from "./Spinner";
export {
  SpringDropdown,
  type SpringDropdownOption,
  type SpringDropdownProps,
} from "./SpringDropdown";
export { SpringInput } from "./SpringInput";
export { SuiteAppIcon, type SuiteAppIconProps } from "./SuiteAppIcon";
export {
  loadSuiteApps,
  peekSuiteAppsCache,
  resetSuiteAppsCacheForTests,
  type SuiteCatalogApp,
} from "./suiteAppsCache";
export {
  localizeSuiteApp,
  localizeSuiteApps,
  resolveSuiteAppLabel,
  type SuiteAppLabelField,
  type SuiteAppLocalizable,
} from "./suiteLabels";
export {
  MarqueeSelectionBox,
  type MarqueeSelectionBoxProps,
} from "./MarqueeSelectionBox";
export {
  ServiceGridCard,
  ServiceTableRow,
  type ServiceExplorerItem,
  type ServiceGridCardProps,
  type ServiceTableRowProps,
} from "./ServiceExplorerItems";
export { ServiceForm, type ServiceFormProps } from "./ServiceForm";
export {
  AnnouncementModal,
  CustomModal,
  MessageModal,
  ScriptureModal,
  WelcomeModal,
  type AnnouncementModalProps,
  type CustomModalProps,
  type MessageModalProps,
  type ScriptureModalProps,
  type WelcomeModalProps,
} from "./service-modals";
export { Surface, type SurfaceProps } from "./Surface";
export {
  SyncStatusBadge,
  type SyncStatusBadgeProps,
  type WorkspaceSyncStatus,
} from "./SyncStatusBadge";
export { Tabs, type TabItem } from "./Tabs";
export {
  ToastContainer,
  type ToastAction,
  type ToastContainerProps,
  type ToastMessage,
  type ToastProgress,
} from "./Toast";
export { useFocusTrap } from "./useFocusTrap";
export { useMarqueeSelection, type SelectionBox } from "./useMarqueeSelection";
export { useOnline } from "./useOnline";
export { usePersonalSettings } from "./usePersonalSettings";
export { usePresence } from "./usePresence";
export { sharedUiT, sharedUiTc, type Language } from "./sharedT";
export {
  WorkspaceAddressBar,
  WorkspaceFrame,
  WorkspaceHeader,
  WorkspaceMain,
  WorkspaceNavItem,
  WorkspaceSidebar,
  WorkspaceSurface,
  type WorkspaceAddressBarProps,
  type WorkspaceAddressSearch,
  type WorkspaceBreadcrumbItem,
  type WorkspaceSidebarItem,
} from "./WorkspaceShell";

export {
  AnyRoleGate,
  Can,
  CanAll,
  CanAny,
  Cannot,
  PermissionsProvider,
  RoleGate,
  RoleSwitch,
  checkPermissionAnyLocally,
  checkPermissionsLocally,
  clearPermissionCache,
  groupPermissions,
  preloadPermissionsForRole,
  useActiveRole,
  useAnyRole,
  useCan,
  useCanAll,
  useCanAny,
  useCannot,
  usePermissionValue,
  usePermissionsContext,
  usePreloadPermissions,
  useRole,
  withPermission,
  withRole,
  type PermissionsContextValue,
  type PermissionsProviderProps,
} from "./permissions";
