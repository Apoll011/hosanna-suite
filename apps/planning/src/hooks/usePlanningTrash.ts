/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getDatabase } from "@hosanna/workspace-data/db";
import { useAgenda, useServices } from "@hosanna/workspace-data/react";
import { useEffect, useState } from "react";
import { track } from "../lib/posthog";

export interface PlanningTrashItem {
  id: string;
  type: "service" | "agenda";
  name: string;
  updatedAt: string;
  purgeAt: string | null;
}

let cachedTrashItems: PlanningTrashItem[] | null = null;

export function usePlanningTrash() {
  const [items, setItems] = useState<PlanningTrashItem[]>(() => cachedTrashItems ?? []);
  const [isLoading, setIsLoading] = useState(() => cachedTrashItems === null);
  const [isError, setIsError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const { restoreService, isRestoring: isRestoringService } = useServices();
  const { restoreEvent, isRestoring: isRestoringEvent } = useAgenda();

  useEffect(() => {
    let isSubscribed = true;
    const subscriptions: { unsubscribe: () => void }[] = [];

    async function subscribeTrash() {
      try {
        const db = await getDatabase();
        if (!isSubscribed) return;

        let services: PlanningTrashItem[] = [];
        let events: PlanningTrashItem[] = [];
        let receivedServices = false;
        let receivedEvents = false;

        const emit = () => {
          if (!receivedServices || !receivedEvents || !isSubscribed) return;
          const next = [...services, ...events].sort((a, b) =>
            b.updatedAt.localeCompare(a.updatedAt),
          );
          cachedTrashItems = next;
          setItems(next);
          setIsLoading(false);
          setIsError(false);
        };

        subscriptions.push(
          db.services.find({ selector: { isDeleted: true } }).$.subscribe((docs) => {
            if (!isSubscribed) return;
            services = docs.map((service) => ({
              id: service.id,
              type: "service",
              name: service.name,
              updatedAt: service.updatedAt ?? service.createdAt ?? "",
              purgeAt: service.purgeAt ?? null,
            }));
            receivedServices = true;
            emit();
          }),
        );

        subscriptions.push(
          db.agendaEvents.find({ selector: { isDeleted: true } }).$.subscribe((docs) => {
            if (!isSubscribed) return;
            events = docs.map((event) => ({
              id: event.id,
              type: "agenda",
              name: event.title,
              updatedAt: event.updatedAt ?? event.createdAt ?? "",
              purgeAt: event.purgeAt ?? null,
            }));
            receivedEvents = true;
            emit();
          }),
        );
      } catch {
        if (!isSubscribed) return;
        setIsLoading(false);
        setIsError(true);
      }
    }

    void subscribeTrash();

    return () => {
      isSubscribed = false;
      subscriptions.forEach((subscription) => subscription.unsubscribe());
    };
  }, [reloadKey]);

  const restoreItem = async (item: PlanningTrashItem) => {
    try {
      if (item.type === "service") await restoreService(item.id);
      else await restoreEvent(item.id);
      track("trash_item_restored", { item_type: item.type, outcome: "success" });
    } catch (error) {
      track("trash_item_restored", { item_type: item.type, outcome: "error" });
      throw error;
    }
  };

  return {
    items,
    isLoading,
    isError,
    retry: () => {
      setIsError(false);
      setIsLoading(cachedTrashItems === null);
      setReloadKey((key) => key + 1);
    },
    restoreItem,
    isRestoring: isRestoringService || isRestoringEvent,
  };
}
