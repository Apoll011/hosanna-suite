// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { AccountCenter } from "@/components/account/AccountCenter";
import { SendNotificationWidget } from "@/components/dashboard/SendNotificationWidget";
import { useActiveOrganization, type OrgMember } from "@/hooks/useActiveOrganization";
import { authClient } from "@/lib/auth/client";
import { useI18n } from "@/lib/ui/i18n";
import { orgInitials, roleLabel } from "@/lib/organization/ui";
import {
  canSaveAccess,
  isLastMemberManager,
  isOnlyOrganizationOwner,
  memberRoleIds,
} from "@/lib/organization/memberRoles";
import {
  can,
  isOwner,
  sanitizeStoredImageUrl,
  serializeAssignedRoles,
  type RoleId,
} from "@hosanna/auth";
import {
  Badge,
  Button,
  Can,
  CanAny,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Spinner,
  Surface,
  Tabs,
  useCan,
} from "@hosanna/ui";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Crown,
  Info,
  Mail,
  PenLine,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { MemberRolePicker } from "./MemberRolePicker";
import { OrganizationLeaveModal } from "./OrganizationLeaveModal";

type OrgInvitation = {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt?: string | Date;
};

type SubTab = "members" | "invites";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function RoleChips({ role, size = "sm" }: { role: string; size?: "sm" | "md" }) {
  const { t } = useI18n();
  const tokens = role
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {tokens.map((token) => (
        <Badge key={token} variant={isOwner(token) ? "accent" : "neutral"} size={size}>
          {isOwner(token) ? <Crown className="mr-1 h-3 w-3" aria-hidden="true" /> : null}
          {roleLabel(token, t)}
        </Badge>
      ))}
    </span>
  );
}

function SelectedRoleSummary({ roles }: { roles: readonly string[] }) {
  const { t } = useI18n();
  return (
    <div className="rounded-lg border border-m3-border/60 bg-m3-sidebar/40 px-3 py-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-m3-secondary">
        {t("settings.members.selectedRoles")}
      </p>
      <div className="mt-1.5">
        <RoleChips role={serializeAssignedRoles(roles)} size="md" />
      </div>
    </div>
  );
}

export function OrgMembersPage({ initialSubTab = "members" }: { initialSubTab?: SubTab } = {}) {
  const { t, locale } = useI18n();
  const { user, organization, activeRoles, capabilities, isLoading, isRefreshing, refresh } =
    useActiveOrganization();
  const { granted: canAccessMembers, loading: permissionLoading } = useCan("member.access");

  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [subTab, setSubTab] = useState<SubTab>(initialSubTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<OrgInvitation[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoles, setInviteRoles] = useState<RoleId[]>(() => memberRoleIds("org.member"));
  const [inviteEmailError, setInviteEmailError] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [cancelInvite, setCancelInvite] = useState<OrgInvitation | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [editInvite, setEditInvite] = useState<OrgInvitation | null>(null);
  const [editInviteRoles, setEditInviteRoles] = useState<RoleId[]>([]);
  const [isUpdatingInvite, setIsUpdatingInvite] = useState(false);
  const [editingRoles, setEditingRoles] = useState(false);
  const [draftRoles, setDraftRoles] = useState<RoleId[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);
  const [roleOverrides, setRoleOverrides] = useState<Record<string, string>>({});
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);

  const showToast = useCallback((msg: string, type: "success" | "error") => {
    setToast({ msg, type });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const members = useMemo(() => {
    const source = organization?.members ?? [];
    if (Object.keys(roleOverrides).length === 0) return source;
    return source.map((member) => ({
      ...member,
      role: roleOverrides[member.id] ?? member.role,
    }));
  }, [organization?.members, roleOverrides]);
  const isOnlyOwner = isOnlyOrganizationOwner(members, user?.id ?? "");

  const selected = useMemo(
    () => (selectedId ? (members.find((member) => member.id === selectedId) ?? null) : null),
    [members, selectedId],
  );

  const fetchInvitations = useCallback(async () => {
    if (!organization?.id || !capabilities.canManageInvites) {
      setInvitations([]);
      return;
    }
    setLoadingInvites(true);
    try {
      const { data } = await authClient.organization.listInvitations({
        query: { organizationId: organization.id },
      });
      setInvitations(
        ((data as OrgInvitation[]) || []).filter((invitation) => invitation.status === "pending"),
      );
    } catch {
      setInvitations([]);
    } finally {
      setLoadingInvites(false);
    }
  }, [organization?.id, capabilities.canManageInvites]);

  useEffect(() => {
    void fetchInvitations();
  }, [fetchInvitations]);

  useEffect(() => {
    if (selectedId && organization && !members.some((member) => member.id === selectedId)) {
      setSelectedId(null);
      setEditingRoles(false);
    }
  }, [selectedId, organization, members]);

  const refreshAll = useCallback(async () => {
    await refresh();
    setRoleOverrides({});
    await fetchInvitations();
  }, [refresh, fetchInvitations]);

  const pendingInvites = invitations;
  const activeSubTab: SubTab = canAccessMembers
    ? subTab === "invites" && !capabilities.canManageInvites
      ? "members"
      : subTab
    : "invites";

  const tabItems = useMemo(() => {
    const items: { id: SubTab; label: string }[] = [];
    if (canAccessMembers) {
      items.push({
        id: "members",
        label: t("settings.members.activeMembers", { count: members.length }),
      });
    }
    if (capabilities.canManageInvites) {
      items.push({
        id: "invites",
        label: t("settings.members.pendingInvites", { count: pendingInvites.length }),
      });
    }
    return items;
  }, [t, members.length, pendingInvites.length, canAccessMembers, capabilities.canManageInvites]);

  const query = searchQuery.trim().toLowerCase();
  const filteredMembers = members.filter((member) => {
    const name = (member.user?.name || "").toLowerCase();
    const email = (member.user?.email || "").toLowerCase();
    return name.includes(query) || email.includes(query);
  });
  const filteredInvites = pendingInvites.filter((invite) =>
    invite.email.toLowerCase().includes(query),
  );

  const emailIsValid = EMAIL_PATTERN.test(inviteEmail.trim());
  const inviteIsGrantable = canSaveAccess(activeRoles, inviteRoles);
  const canSubmitInvite =
    emailIsValid && inviteRoles.length > 0 && inviteIsGrantable && !isInviting;

  const closeInvite = () => {
    setIsInviteOpen(false);
    setInviteEmail("");
    setInviteRoles(memberRoleIds("org.member"));
    setInviteEmailError(null);
  };

  const openMember = (member: OrgMember) => {
    setSelectedId(member.id);
    setEditingRoles(false);
    setDraftRoles(memberRoleIds(member.role));
    setConfirmRemove(false);
    setConfirmLeave(false);
  };

  const closeMember = () => {
    setSelectedId(null);
    setEditingRoles(false);
    setConfirmRemove(false);
    setConfirmLeave(false);
  };

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    const email = inviteEmail.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setInviteEmailError(t("settings.members.invalidEmail"));
      return;
    }
    if (inviteRoles.length === 0 || !canSaveAccess(activeRoles, inviteRoles)) return;

    setIsInviting(true);
    try {
      const { error } = await authClient.organization.inviteMember({
        email,
        role: serializeAssignedRoles(inviteRoles),
        organizationId: organization?.id,
      });
      if (error) throw new Error(error.message);
      showToast(t("settings.members.inviteSuccess", { email }), "success");
      closeInvite();
      await fetchInvitations();
    } catch {
      showToast(t("settings.members.inviteError"), "error");
    } finally {
      setIsInviting(false);
    }
  };

  const handleResend = async (invite: OrgInvitation) => {
    setResendingId(invite.id);
    try {
      const { error } = await authClient.organization.inviteMember({
        email: invite.email,
        role: invite.role,
        organizationId: organization?.id,
        resend: true,
      });
      if (error) throw new Error(error.message);
      showToast(t("settings.members.resendSuccess", { email: invite.email }), "success");
      await fetchInvitations();
    } catch {
      showToast(t("settings.members.resendError"), "error");
    } finally {
      setResendingId(null);
    }
  };

  const confirmCancel = async () => {
    if (!cancelInvite) return;
    const invite = cancelInvite;
    const previousInvitations = invitations;
    setInvitations((current) => current.filter((item) => item.id !== invite.id));
    setIsCancelling(true);
    try {
      const { error } = await authClient.organization.cancelInvitation({
        invitationId: invite.id,
      });
      if (error) throw new Error(error.message);
      setCancelInvite(null);
      showToast(t("settings.members.inviteCancelled", { email: invite.email }), "success");
      await fetchInvitations();
    } catch {
      setInvitations(previousInvitations);
      showToast(t("settings.members.cancelError"), "error");
    } finally {
      setIsCancelling(false);
    }
  };

  const openEditInvite = (invite: OrgInvitation) => {
    setEditInvite(invite);
    setEditInviteRoles(memberRoleIds(invite.role));
  };

  const handleUpdateInvite = async () => {
    if (!editInvite) return;
    const invite = editInvite;
    if (!canSaveAccess(activeRoles, editInviteRoles)) return;
    const nextRole = serializeAssignedRoles(editInviteRoles);
    const previousInvitations = invitations;

    setInvitations((current) =>
      current.map((item) => (item.id === invite.id ? { ...item, role: nextRole } : item)),
    );
    setEditInvite(null);
    setIsUpdatingInvite(true);
    try {
      const cancelled = await authClient.organization.cancelInvitation({
        invitationId: invite.id,
      });
      if (cancelled.error) throw new Error(cancelled.error.message);
      const invited = await authClient.organization.inviteMember({
        email: invite.email,
        role: nextRole,
        organizationId: organization?.id,
      });
      if (invited.error) throw new Error(invited.error.message);
      showToast(t("settings.members.inviteUpdated", { email: invite.email }), "success");
      await fetchInvitations();
    } catch {
      setInvitations(previousInvitations);
      setEditInvite(invite);
      setEditInviteRoles(memberRoleIds(invite.role));
      showToast(t("settings.members.inviteUpdateError"), "error");
      await fetchInvitations();
    } finally {
      setIsUpdatingInvite(false);
    }
  };

  const startEditRoles = () => {
    if (!selected) return;
    setDraftRoles(memberRoleIds(selected.role));
    setEditingRoles(true);
  };

  const handleRolesSave = async () => {
    if (!selected) return;
    if (!canSaveAccess(activeRoles, draftRoles)) return;
    const memberId = selected.id;
    const nextRole = serializeAssignedRoles(draftRoles);
    const previousOverride = roleOverrides[memberId];

    setRoleOverrides((current) => ({ ...current, [memberId]: nextRole }));
    setEditingRoles(false);
    setSavingRoles(true);
    try {
      const { error } = await authClient.organization.updateMemberRole({
        memberId,
        role: nextRole,
      });
      if (error) throw new Error(error.message);
      showToast(t("settings.members.accessUpdated"), "success");
      await refresh();
      setRoleOverrides((current) => {
        const next = { ...current };
        delete next[memberId];
        return next;
      });
    } catch {
      setRoleOverrides((current) => {
        const next = { ...current };
        if (previousOverride === undefined) delete next[memberId];
        else next[memberId] = previousOverride;
        return next;
      });
      setEditingRoles(true);
      showToast(t("settings.members.accessUpdateError"), "error");
    } finally {
      setSavingRoles(false);
    }
  };

  const handleRemove = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const { error } = await authClient.organization.removeMember({
        memberIdOrEmail: selected.id || selected.user?.email || "",
      });
      if (error) throw new Error(error.message);
      showToast(t("settings.members.memberRemoved"), "success");
      setConfirmRemove(false);
      setSelectedId(null);
      await refresh();
    } catch {
      showToast(t("settings.members.memberRemoveError"), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (isOnlyOwner) return;
    setBusy(true);
    try {
      const { error } = await authClient.organization.leave({
        organizationId: organization?.id || "",
      });
      if (error) throw new Error(error.message);
      showToast(t("settings.memberProfile.leaveSuccess"), "success");
      setConfirmLeave(false);
      setSelectedId(null);
      window.location.assign("/onboarding");
    } catch {
      showToast(t("settings.memberProfile.leaveError", { error: "" }), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleOwnershipTransferred = async () => {
    setConfirmLeave(false);
    showToast(t("settings.memberProfile.transferSuccess"), "success");
    await refresh();
  };

  const formatRelativeDays = (date?: string | Date) => {
    if (!date) return "";
    const diffDays = Math.round((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return t("settings.members.today");
    if (diffDays > 0) return t("settings.members.inDays", { count: diffDays });
    return t("settings.members.daysAgo", { count: Math.abs(diffDays) });
  };

  if ((isLoading && !organization) || permissionLoading) {
    return (
      <AccountCenter>
        <div className="flex justify-center py-16">
          <Spinner size="md" label={t("common.loading")} />
        </div>
      </AccountCenter>
    );
  }

  if (!organization) {
    return (
      <AccountCenter>
        <Surface>
          <p className="text-sm text-m3-secondary">{t("org.noOrganization")}</p>
        </Surface>
      </AccountCenter>
    );
  }

  if (!canAccessMembers && !capabilities.canManageInvites) {
    return (
      <AccountCenter>
        <Surface>
          <h2 className="text-sm font-semibold text-m3-text">{t("org.permissionDeniedTitle")}</h2>
          <p className="mt-1 text-sm text-m3-secondary">{t("org.permissionDeniedDesc")}</p>
        </Surface>
      </AccountCenter>
    );
  }

  if (selected) {
    const isSelf = user?.id === selected.userId;
    const name = selected.user?.name || selected.user?.email || t("settings.members.memberRole");
    const joined = selected.createdAt
      ? new Intl.DateTimeFormat(locale, {
          day: "2-digit",
          month: "long",
          year: "numeric",
        }).format(new Date(selected.createdAt))
      : null;
    const selectedRole = roleOverrides[selected.id] ?? selected.role;
    const selectedRoles = memberRoleIds(selectedRole);
    const ownerMember = isOwner(selectedRole);
    const canEdit = capabilities.canManageMembers && !isSelf && !ownerMember;
    const lastManager = isLastMemberManager(members, selected.id);
    const roleSaveDisabled =
      savingRoles ||
      !canSaveAccess(activeRoles, draftRoles) ||
      serializeAssignedRoles(draftRoles) === serializeAssignedRoles(selectedRole);
    const userId = selected.userId || selected.user?.id || null;

    return (
      <AccountCenter toast={toast}>
        <div className="space-y-5">
          <button
            type="button"
            onClick={closeMember}
            className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-m3-secondary transition-colors hover:text-m3-text"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("settings.memberProfile.backToList")}
          </button>

          <Surface className="space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-m3-primary/12 text-lg font-semibold text-m3-primary">
                  {sanitizeStoredImageUrl(selected.user?.image) ? (
                    <img
                      src={sanitizeStoredImageUrl(selected.user?.image)!}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    orgInitials(name)
                  )}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-xl font-semibold tracking-tight text-m3-text">
                      {name}
                    </h2>
                    {isSelf ? (
                      <Badge variant="neutral" size="sm">
                        {t("settings.members.you")}
                      </Badge>
                    ) : null}
                  </div>
                  {selected.user?.email ? (
                    <p className="flex items-center gap-1.5 truncate text-sm text-m3-secondary">
                      <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {selected.user.email}
                    </p>
                  ) : null}
                  {joined ? (
                    <p className="flex items-center gap-1.5 text-xs text-m3-secondary">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {t("settings.memberProfile.memberSince", { date: joined })}
                    </p>
                  ) : null}
                </div>
              </div>

              {canEdit && !editingRoles ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={startEditRoles}
                  icon={<PenLine className="h-3.5 w-3.5" />}
                  className="self-start"
                >
                  {t("settings.members.editAccess")}
                </Button>
              ) : null}
            </div>

            <div className="space-y-2 border-t border-m3-border/60 pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-m3-text">
                  <Shield className="h-4 w-4 text-m3-primary" aria-hidden="true" />
                  {t("settings.members.accessTitle")}
                </h3>
                <span className="text-caption tabular-nums">
                  {t("settings.members.selectedRolesCount", { count: selectedRoles.length })}
                </span>
              </div>
              <p className="text-xs text-m3-secondary">{t("settings.members.accessHint")}</p>
              <div className="pt-1">
                <RoleChips role={selectedRole} size="md" />
              </div>
              {ownerMember ? (
                <p className="flex items-start gap-2 rounded-lg border border-m3-border/60 bg-m3-sidebar/45 px-3 py-2 text-xs text-m3-secondary">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t("settings.memberProfile.ownerExclusiveNote")}
                </p>
              ) : lastManager && capabilities.canManageMembers ? (
                <p className="flex items-start gap-2 rounded-lg border border-m3-warning/25 bg-m3-warning/[0.06] px-3 py-2 text-xs text-m3-secondary">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-m3-warning"
                    aria-hidden="true"
                  />
                  {t("settings.memberProfile.lastManagerNote")}
                </p>
              ) : null}
            </div>

            {editingRoles && canEdit ? (
              <div className="space-y-4 border-t border-m3-border/60 pt-4">
                <MemberRolePicker
                  value={draftRoles}
                  onChange={setDraftRoles}
                  actorRoles={activeRoles}
                  keepSelected={
                    lastManager
                      ? selectedRoles.filter((role) => can([role], "member.update"))
                      : undefined
                  }
                  idPrefix="member-role"
                  disabled={savingRoles}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={savingRoles}
                    onClick={() => {
                      setEditingRoles(false);
                      setDraftRoles(memberRoleIds(selectedRole));
                    }}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={savingRoles}
                    disabled={roleSaveDisabled}
                    onClick={() => void handleRolesSave()}
                  >
                    {t("settings.members.saveAccess")}
                  </Button>
                </div>
              </div>
            ) : null}
          </Surface>

          <Surface className="space-y-4">
            <h3 className="text-sm font-semibold text-m3-text">
              {t("settings.memberProfile.detailsTitle")}
            </h3>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {userId ? (
                <div className="rounded-lg border border-m3-border/60 bg-m3-sidebar/35 px-3.5 py-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-m3-secondary">
                    {t("settings.memberProfile.userId")}
                  </dt>
                  <dd className="mt-1 break-all font-mono text-xs text-m3-text">{userId}</dd>
                </div>
              ) : null}
              {selected.id ? (
                <div className="rounded-lg border border-m3-border/60 bg-m3-sidebar/35 px-3.5 py-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-m3-secondary">
                    {t("settings.memberProfile.memberId")}
                  </dt>
                  <dd className="mt-1 break-all font-mono text-xs text-m3-text">{selected.id}</dd>
                </div>
              ) : null}
              {joined ? (
                <div className="rounded-lg border border-m3-border/60 bg-m3-sidebar/35 px-3.5 py-3 sm:col-span-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-m3-secondary">
                    {t("settings.memberProfile.joinedLabel")}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-m3-text">{joined}</dd>
                </div>
              ) : null}
            </dl>

            {isSelf ? (
              <div className="space-y-3 border-t border-m3-danger/15 pt-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-m3-danger" aria-hidden="true" />
                  <h4 className="text-sm font-semibold text-m3-danger">{t("org.danger.title")}</h4>
                </div>
                <p className="text-xs text-m3-secondary">{t("org.danger.leaveDesc")}</p>
                {isOnlyOwner ? (
                  <p className="text-xs text-m3-secondary" id="leave-owner-restriction">
                    {t("settings.memberProfile.onlyOwnerLeaveNote")}{" "}
                    <Link
                      href="/account/organization/members"
                      className="font-medium text-m3-primary hover:underline"
                    >
                      {t("account.nav.members")}
                    </Link>
                  </p>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isRefreshing}
                  aria-describedby={isOnlyOwner ? "leave-owner-restriction" : undefined}
                  onClick={() => setConfirmLeave(true)}
                >
                  {t("settings.memberProfile.leaveOrg")}
                </Button>
              </div>
            ) : (
              <Can permission="member.delete">
                <div className="space-y-3 border-t border-m3-danger/15 pt-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-m3-danger" aria-hidden="true" />
                    <h4 className="text-sm font-semibold text-m3-danger">
                      {t("org.danger.title")}
                    </h4>
                  </div>
                  <p className="text-xs text-m3-secondary">
                    {t("settings.memberProfile.removeConfirmText", { name })}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmRemove(true)}
                    icon={<Trash2 className="h-3.5 w-3.5 text-m3-danger" />}
                  >
                    {t("settings.memberProfile.removeMember")}
                  </Button>
                </div>
              </Can>
            )}
          </Surface>

          <Modal
            isOpen={confirmRemove}
            onClose={() => setConfirmRemove(false)}
            title={t("settings.memberProfile.removeConfirmTitle")}
          >
            <div className="space-y-4 pt-2">
              <p className="text-sm text-m3-secondary">
                {t("settings.memberProfile.removeConfirmText", { name })}
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setConfirmRemove(false)}>
                  {t("common.back")}
                </Button>
                <Button variant="primary" isLoading={busy} onClick={() => void handleRemove()}>
                  {t("settings.memberProfile.removeMember")}
                </Button>
              </div>
            </div>
          </Modal>

          <OrganizationLeaveModal
            isOpen={confirmLeave}
            onClose={() => setConfirmLeave(false)}
            isOnlyOwner={isOnlyOwner}
            members={members}
            currentUserId={user?.id ?? ""}
            isLeaving={busy}
            onLeave={() => void handleLeave()}
            onTransferred={handleOwnershipTransferred}
          />
        </div>
      </AccountCenter>
    );
  }

  return (
    <AccountCenter toast={toast}>
      <div className="space-y-5">
        <PageHeader
          title={t(canAccessMembers ? "org.members.title" : "org.invitations.title")}
          description={t(canAccessMembers ? "org.members.desc" : "org.invitations.description")}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void refreshAll()}
                aria-label={t("common.refresh")}
                title={t("common.refresh")}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </Button>
              <CanAny permissions={["invitation.create"]}>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsInviteOpen(true)}
                  icon={<UserPlus className="h-4 w-4" />}
                >
                  {t("settings.members.inviteMember")}
                </Button>
              </CanAny>
            </div>
          }
        />

        {tabItems.length > 1 ? (
          <Tabs
            items={tabItems}
            value={activeSubTab}
            onChange={(id) => setSubTab(id as SubTab)}
            aria-label={t("org.members.title")}
          />
        ) : null}

        <Input
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={
            activeSubTab === "members"
              ? t("settings.members.searchPlaceholder")
              : t("settings.members.searchInvitesPlaceholder")
          }
          icon={<Search className="h-4 w-4" />}
        />

        {activeSubTab === "members" ? (
          <div className="space-y-6">
            {filteredMembers.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title={t("settings.members.noMembersTitle")}
                description={t("settings.members.noMembersDesc")}
              />
            ) : (
              <Surface padding="none" className="overflow-hidden">
                <ul className="divide-y divide-m3-border/50">
                  {filteredMembers.map((member) => {
                    const name =
                      member.user?.name || member.user?.email || t("settings.members.memberRole");
                    const isSelf = user?.id === member.userId;
                    return (
                      <li key={member.id}>
                        <button
                          type="button"
                          onClick={() => openMember(member)}
                          className="group flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-m3-sidebar/50 sm:items-center sm:px-4"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-m3-primary/12 text-xs font-semibold text-m3-primary">
                            {sanitizeStoredImageUrl(member.user?.image) ? (
                              <img
                                src={sanitizeStoredImageUrl(member.user?.image)!}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              orgInitials(name)
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <p className="truncate text-sm font-medium text-m3-text">
                                {name}
                                {isSelf ? (
                                  <span className="font-normal text-m3-secondary">
                                    {" "}
                                    · {t("settings.members.you")}
                                  </span>
                                ) : null}
                              </p>
                            </div>
                            <p className="truncate text-xs text-m3-secondary">
                              {member.user?.email}
                            </p>
                            <div className="mt-1.5 sm:hidden">
                              <RoleChips role={member.role} />
                            </div>
                          </div>
                          <div className="hidden shrink-0 items-center gap-2 sm:flex">
                            <RoleChips role={member.role} />
                            <ChevronRight
                              className="h-4 w-4 text-m3-secondary/50 transition-colors group-hover:text-m3-secondary"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Surface>
            )}

            <Can permission="notification.sent">
              <section
                className="border-t border-m3-border pt-5"
                aria-label={t("home.widgets.sendNotification.title")}
              >
                <SendNotificationWidget
                  instance={{
                    instanceId: "organization-members-notification-box",
                    widget: "auth.send-notification",
                    x: 0,
                    y: 0,
                    w: 12,
                    h: 4,
                  }}
                />
              </section>
            </Can>
          </div>
        ) : null}

        {activeSubTab === "invites" ? (
          <CanAny
            permissions={["invitation.create", "invitation.cancel"]}
            fallback={
              <Surface className="py-10 text-center">
                <p className="text-sm text-m3-secondary">{t("settings.members.noInviteAccess")}</p>
              </Surface>
            }
          >
            {loadingInvites && invitations.length === 0 ? (
              <div className="flex justify-center py-12">
                <Spinner size="md" label={t("settings.members.loadingInvites")} />
              </div>
            ) : filteredInvites.length === 0 ? (
              <EmptyState
                icon={<Mail className="h-5 w-5" />}
                title={t("settings.members.noInvitesTitle")}
                description={t("settings.members.noInvitesDesc")}
                actionLabel={
                  capabilities.canManageInvites ? t("settings.members.inviteMember") : undefined
                }
                onAction={capabilities.canManageInvites ? () => setIsInviteOpen(true) : undefined}
              />
            ) : (
              <Surface padding="none" className="overflow-hidden">
                <ul className="divide-y divide-m3-border/50">
                  {filteredInvites.map((invite) => {
                    const expired = invite.expiresAt
                      ? new Date(invite.expiresAt).getTime() < Date.now()
                      : false;
                    return (
                      <li
                        key={invite.id}
                        className="flex flex-col gap-3 px-3.5 py-3.5 sm:flex-row sm:items-center sm:px-4"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-m3-sidebar text-m3-secondary">
                            <Mail className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-m3-text">
                              {invite.email}
                            </p>
                            <p className="text-xs text-m3-secondary">
                              {expired
                                ? t("settings.members.expired")
                                : invite.expiresAt
                                  ? t("settings.members.expires", {
                                      date: formatRelativeDays(invite.expiresAt),
                                    })
                                  : null}
                            </p>
                            <div className="mt-1.5">
                              <RoleChips role={invite.role} />
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                          <Can permission="invitation.create">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditInvite(invite)}
                              icon={<PenLine className="h-3.5 w-3.5" />}
                            >
                              <span className="hidden sm:inline">
                                {t("settings.members.editAccess")}
                              </span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void handleResend(invite)}
                              disabled={resendingId === invite.id}
                              aria-label={t("settings.members.resendInviteTitle")}
                              title={t("settings.members.resendInviteTitle")}
                            >
                              {resendingId === invite.id ? (
                                <Spinner size="sm" />
                              ) : (
                                <Send className="h-4 w-4" aria-hidden="true" />
                              )}
                            </Button>
                          </Can>
                          <Can permission="invitation.cancel">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setCancelInvite(invite)}
                              aria-label={t("settings.members.cancelInviteTitle")}
                              title={t("settings.members.cancelInviteTitle")}
                            >
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </Can>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Surface>
            )}
          </CanAny>
        ) : null}

        <Modal
          isOpen={isInviteOpen}
          onClose={closeInvite}
          title={t("settings.members.inviteModalTitle")}
          maxWidth="xl"
          footer={
            <>
              <Button variant="outline" type="button" onClick={closeInvite}>
                {t("common.cancel")}
              </Button>
              <Button
                variant="primary"
                type="submit"
                form="invite-member-form"
                disabled={!canSubmitInvite}
                isLoading={isInviting}
              >
                {isInviting ? t("settings.members.sending") : t("settings.members.sendInvite")}
              </Button>
            </>
          }
        >
          <form id="invite-member-form" onSubmit={(event) => void handleInvite(event)}>
            <div className="space-y-5">
              <p className="text-sm text-m3-secondary">{t("settings.members.inviteModalDesc")}</p>
              <label className="block">
                <span className="mb-1.5 block text-label">{t("settings.members.emailLabel")}</span>
                <input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(event) => {
                    setInviteEmail(event.target.value);
                    if (inviteEmailError) setInviteEmailError(null);
                  }}
                  placeholder={t("settings.members.emailPlaceholder")}
                  aria-invalid={Boolean(inviteEmailError)}
                  aria-describedby={inviteEmailError ? "invite-email-error" : undefined}
                  // eslint-disable-next-line jsx-a11y/no-autofocus -- first-field focus is intentional
                  autoFocus
                  required
                  disabled={isInviting}
                  autoComplete="off"
                  spellCheck={false}
                  className="min-h-10 w-full rounded-md border border-m3-border bg-m3-card px-3.5 py-2.5 text-sm text-m3-text placeholder:text-m3-secondary/70 focus:border-m3-primary focus:outline-none focus:ring-2 focus:ring-m3-primary/25 disabled:opacity-60"
                />
                {inviteEmailError ? (
                  <span id="invite-email-error" className="mt-1 block text-xs text-m3-danger">
                    {inviteEmailError}
                  </span>
                ) : null}
              </label>
              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-label">{t("settings.members.roleLabel")}</span>
                  <span className="text-caption tabular-nums">
                    {t("settings.members.selectedRolesCount", { count: inviteRoles.length })}
                  </span>
                </div>
                <p className="text-xs text-m3-secondary">{t("settings.members.rolePickerHint")}</p>
                <MemberRolePicker
                  value={inviteRoles}
                  onChange={setInviteRoles}
                  actorRoles={activeRoles}
                  idPrefix="invite-role"
                  disabled={isInviting}
                />
              </div>
              <SelectedRoleSummary roles={inviteRoles} />
              {!inviteIsGrantable ? (
                <p className="flex items-start gap-2 text-xs text-m3-secondary">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-m3-warning" />
                  {t("settings.members.cannotGrant")}
                </p>
              ) : null}
            </div>
          </form>
        </Modal>

        <Modal
          isOpen={!!editInvite}
          onClose={() => setEditInvite(null)}
          title={t("settings.members.editInviteTitle")}
          maxWidth="xl"
          footer={
            <>
              <Button variant="outline" type="button" onClick={() => setEditInvite(null)}>
                {t("common.cancel")}
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleUpdateInvite()}
                disabled={
                  isUpdatingInvite ||
                  editInviteRoles.length === 0 ||
                  !canSaveAccess(activeRoles, editInviteRoles)
                }
                isLoading={isUpdatingInvite}
              >
                {isUpdatingInvite
                  ? t("settings.members.updatingInvite")
                  : t("settings.members.updateInvite")}
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            <p className="text-sm text-m3-secondary">
              {t("settings.members.editInviteDesc", { email: editInvite?.email ?? "" })}
            </p>
            <p className="flex items-start gap-2 rounded-lg border border-m3-border/60 bg-m3-sidebar/45 px-3 py-2.5 text-xs text-m3-secondary">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t("settings.members.editInviteWarning")}
            </p>
            <MemberRolePicker
              value={editInviteRoles}
              onChange={setEditInviteRoles}
              actorRoles={activeRoles}
              idPrefix="edit-invite-role"
              disabled={isUpdatingInvite}
            />
            <SelectedRoleSummary roles={editInviteRoles} />
          </div>
        </Modal>

        <Modal
          isOpen={!!cancelInvite}
          onClose={() => setCancelInvite(null)}
          title={t("settings.members.cancelModalTitle")}
        >
          <div className="space-y-4 pt-2">
            <p className="text-sm text-m3-secondary">
              {cancelInvite
                ? t("settings.members.cancelModalConfirm", { email: cancelInvite.email })
                : null}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCancelInvite(null)}>
                {t("common.back")}
              </Button>
              <Button
                variant="primary"
                onClick={() => void confirmCancel()}
                disabled={isCancelling}
                isLoading={isCancelling}
              >
                {t("settings.members.confirmCancel")}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </AccountCenter>
  );
}
