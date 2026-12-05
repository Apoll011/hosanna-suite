/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getDatabase } from "@hosanna/workspace-data/db";
import { useEffect, useMemo, useState } from "react";
import {
  getPlanningNavCounts,
  type PlanningNavCountEvent,
  type PlanningNavCountService,
  type PlanningNavCounts,
} from "../utils/planningNavCounts";

interface PlanningNavCountSnapshot {
  services: PlanningNavCountService[];
  events: PlanningNavCountEvent[];
}

export interface PlanningNavCountsResult {
  counts: PlanningNavCounts | null;
  isLoading: boolean;
  isError: boolean;
}

/**
 * Live item counts for the Planning sidebar.
 *
 * Reads the organization-scoped local database that Planning already
 * replicates, so switching workspaces swaps the counts with the data and
 * mutations update them without a separate fetch.
 */
export function usePlanningNavCounts(): PlanningNavCountsResult {
  const [snapshot, setSnapshot] = useState<PlanningNavCountSnapshot | null>(null);
  const [isError, setIsError] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let isSubscribed = true;
    const subscriptions: { unsubscribe: () => void }[] = [];
    let services: PlanningNavCountService[] | null = null;
    let events: PlanningNavCountEvent[] | null = null;

    const emit = () => {
      if (!isSubscribed || services === null || events === null) return;
      setSnapshot({ services, events });
      setIsError(false);
    };

    void (async () => {
      try {
        const db = await getDatabase();
        if (!isSubscribed) return;

        subscriptions.push(
          db.services.find({ selector: {} }).$.subscribe((docs) => {
            services = docs.map((doc) => ({
              archived: doc.archived,
              isDeleted: doc.isDeleted,
            }));
            emit();
          }),
        );

        subscriptions.push(
          db.agendaEvents.find({ selector: {} }).$.subscribe((docs) => {
            events = docs.map((doc) => ({
              date: doc.date,
              time: doc.time,
              linkedServiceId: doc.linkedServiceId,
              isDeleted: doc.isDeleted,
            }));
            emit();
          }),
        );
      } catch (error) {
        if (!isSubscribed) return;
        console.error("Failed to count Planning sidebar items", error);
        setIsError(true);
      }
    })();

    return () => {
      isSubscribed = false;
      for (const subscription of subscriptions) subscription.unsubscribe();
    };
  }, []);

  const counts = useMemo(
    () => (snapshot ? getPlanningNavCounts(snapshot.services, snapshot.events, now) : null),
    [now, snapshot],
  );

  return {
    counts,
    isLoading: snapshot === null && !isError,
    isError,
  };
}
