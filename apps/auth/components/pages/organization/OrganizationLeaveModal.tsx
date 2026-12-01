// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import type { OrgMember } from "@/hooks/useActiveOrganization";
import { useI18n } from "@/lib/ui/i18n";
import { Button, Modal, SpringDropdown } from "@hosanna/ui";
import Link from "next/link";
import { useMemo, useState } from "react";

type OrganizationLeaveModalProps = {
  isOpen: boolean;
  onClose: () => void;
  isOnlyOwner: boolean;
  members: readonly OrgMember[];
  currentUserId: string;
  isLeaving: boolean;
  onLeave: () => void;
  onTransferred: () => Promise<void>;
};

export function OrganizationLeaveModal({
  isOpen,
  onClose,
  isOnlyOwner,
  members,
  currentUserId,
  isLeaving,
  onLeave,
  onTransferred,
}: OrganizationLeaveModalProps) {
  const { t } = useI18n();
  const [targetMemberId, setTargetMemberId] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  const transferOptions = useMemo(
    () => [
      { id: "", label: t("settings.memberProfile.transferTargetPlaceholder") },
      ...members
        .filter((member) => member.userId !== currentUserId)
        .map((member) => ({
          id: member.id,
          label: member.user?.name || member.user?.email || member.userId,
        })),
    ],
    [members, currentUserId, t],
  );
  const hasTransferTarget = transferOptions.length > 1;

  const transferOwnership = async () => {
    if (!targetMemberId || isTransferring) return;
    setIsTransferring(true);
    setTransferError(null);
    try {
      const response = await fetch("/api/organization/transfer-ownership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetMemberId }),
      });
      if (!response.ok) throw new Error("Ownership transfer failed");
      setTargetMemberId("");
      await onTransferred();
    } catch {
      setTransferError(t("settings.memberProfile.transferError"));
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isOnlyOwner
          ? t("settings.memberProfile.onlyOwnerLeaveTitle")
          : t("settings.memberProfile.leaveConfirmTitle")
      }
    >
      {isOnlyOwner ? (
        <div className="space-y-4 pt-2">
          <p className="text-sm text-m3-secondary">
            {t("settings.memberProfile.onlyOwnerLeaveNote")}
          </p>
          <p className="text-sm text-m3-secondary">
            {t("settings.memberProfile.transferOwnershipDesc")}
          </p>
          {hasTransferTarget ? (
            <div className="space-y-2">
              <span className="text-label">{t("settings.memberProfile.transferTargetLabel")}</span>
              <SpringDropdown
                mode="single"
                selected={targetMemberId}
                onChange={setTargetMemberId}
                options={transferOptions}
                ariaLabel={t("settings.memberProfile.transferTargetLabel")}
                className="w-full"
                disabled={isTransferring}
              />
            </div>
          ) : (
            <p className="text-sm text-m3-secondary">
              {t("settings.memberProfile.transferNoMembers")}{" "}
              <Link
                href="/account/organization/members"
                className="font-medium text-m3-primary hover:underline"
              >
                {t("account.nav.members")}
              </Link>
            </p>
          )}
          {transferError ? (
            <p className="text-sm text-m3-danger" role="alert">
              {transferError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={isTransferring} onClick={onClose}>
              {t("common.back")}
            </Button>
            <Button
              variant="primary"
              isLoading={isTransferring}
              disabled={!targetMemberId || !hasTransferTarget || isTransferring}
              onClick={() => void transferOwnership()}
            >
              {t("settings.memberProfile.transferOwnership")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 pt-2">
          <p className="text-sm text-m3-secondary">
            {t("settings.memberProfile.leaveConfirmText")}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {t("common.back")}
            </Button>
            <Button variant="primary" isLoading={isLeaving} onClick={onLeave}>
              {t("settings.memberProfile.leaveOrg")}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
