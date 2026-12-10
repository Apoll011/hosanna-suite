// SPDX-License-Identifier: AGPL-3.0-only
import { useCalendar } from "../../contexts/calendar-context";
import type { IUser } from "../../interfaces";
import { cn } from "../../lib/cn";
import { calendarT } from "../../utils/locale";

import { AvatarGroup } from "../../ui/avatar-group";
import { Avatar, AvatarFallback, AvatarImage } from "../../ui/avatar";
import { SpringDropdown, type SpringDropdownOption } from "@hosanna/ui";
import { useMemo } from "react";

export interface UserSelectDropdownProps {
  users: readonly IUser[];
  selectedUserId: string;
  onSelectUser: (userId: string) => void;
  locale?: string;
  allLabel?: string;
  ariaLabel?: string;
  className?: string;
}

export function UserSelectDropdown({
  users,
  selectedUserId,
  onSelectUser,
  locale,
  allLabel,
  ariaLabel,
  className,
}: UserSelectDropdownProps) {
  const t = calendarT(locale);
  const resolvedAllLabel = allLabel ?? t("calendar.allPeople");
  const resolvedAriaLabel = ariaLabel ?? t("calendar.filterPeople");
  const options = useMemo<SpringDropdownOption<string>[]>(
    () => [
      {
        id: "all",
        label: resolvedAllLabel,
        icon: (
          <AvatarGroup max={2}>
            {users.map((user) => (
              <Avatar key={user.id} className="size-5 text-[0.625rem]">
                <AvatarImage
                  src={user.avatarUrl ?? user.picturePath ?? undefined}
                  alt={user.name}
                />
                <AvatarFallback className="text-[0.625rem]">{user.name[0] ?? "?"}</AvatarFallback>
              </Avatar>
            ))}
          </AvatarGroup>
        ),
      },
      ...users.map((user) => ({
        id: user.id,
        label: user.name,
        icon: (
          <Avatar className="size-5">
            <AvatarImage src={user.avatarUrl ?? user.picturePath ?? undefined} alt={user.name} />
            <AvatarFallback className="text-[0.625rem]">{user.name[0] ?? "?"}</AvatarFallback>
          </Avatar>
        ),
      })),
    ],
    [users, resolvedAllLabel],
  );

  if (!users || users.length === 0) return null;

  return (
    <SpringDropdown
      mode="single"
      options={options}
      selected={selectedUserId}
      onChange={onSelectUser}
      ariaLabel={resolvedAriaLabel}
      className={cn("h-8 min-w-0 flex-1 self-center md:max-w-48", className)}
    />
  );
}

export function UserSelect() {
  const { users, selectedUserId, setSelectedUserId, locale } = useCalendar();
  return (
    <UserSelectDropdown
      users={users}
      selectedUserId={selectedUserId}
      onSelectUser={setSelectedUserId}
      locale={locale}
    />
  );
}
