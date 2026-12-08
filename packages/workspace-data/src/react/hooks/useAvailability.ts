// SPDX-License-Identifier: AGPL-3.0-only
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  blockoutOccursOn,
  blockoutsByDate,
  blockoutsForDate,
  unavailableMemberIdsForDate,
} from "../../availability";
import { getDatabase } from "../../db/database";
import type { AvailabilityBlockout } from "../../types";

const byStartDate = (a: AvailabilityBlockout, b: AvailabilityBlockout) =>
  a.startDate === b.startDate
    ? (a.createdAt?.localeCompare(b.createdAt ?? "") ?? 0)
    : a.startDate.localeCompare(b.startDate);

export function useAvailability() {
  const [blockouts, setBlockouts] = useState<AvailabilityBlockout[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isSubscribed = true;
    let subscription: { unsubscribe: () => void } | null = null;

    async function subscribe() {
      try {
        const db = await getDatabase();
        if (!isSubscribed) return;
        subscription = db.availabilityBlockouts.find({ selector: {} }).$.subscribe((docs) => {
          if (!isSubscribed) return;
          setBlockouts(
            docs
              .filter((doc) => !doc.isDeleted)
              .map((doc) => doc.toJSON() as unknown as AvailabilityBlockout)
              .sort(byStartDate),
          );
          setIsLoading(false);
        });
      } catch (err) {
        console.error("Failed to query availability blockouts from RxDB", err);
        if (!isSubscribed) return;
        setIsLoading(false);
      }
    }

    void subscribe();
    return () => {
      isSubscribed = false;
      if (subscription) subscription.unsubscribe();
    };
  }, []);

  const unavailableMemberIds = useCallback(
    (date: string) => unavailableMemberIdsForDate(blockouts, date),
    [blockouts],
  );

  const forDate = useCallback((date: string) => blockoutsForDate(blockouts, date), [blockouts]);

  const forRange = useCallback(
    (from: string, to: string) => blockoutsByDate(blockouts, from, to),
    [blockouts],
  );

  const isUnavailable = useCallback(
    (memberId: string, date: string) =>
      blockouts.some(
        (blockout) => blockout.memberId === memberId && blockoutOccursOn(blockout, date),
      ),
    [blockouts],
  );

  return useMemo(
    () => ({
      blockouts,
      isLoading,
      unavailableMemberIds,
      forDate,
      forRange,
      isUnavailable,
    }),
    [blockouts, isLoading, unavailableMemberIds, forDate, forRange, isUnavailable],
  );
}
