/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getDatabase } from "@hosanna/workspace-data/db";
import { useEffect, useState } from "react";
import { useAgenda } from "./useAgenda";
import { useServices } from "./useServices";

export interface PlanningTrashItem {
  id: string;
  type: "service" | "agenda";
  name: string;
  updatedAt: string;
  purgeAt: string | null;
}

export function usePlanningTrash() {
  const [items, setItems] = useState<PlanningTrashItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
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
          setItems([...services, ...events].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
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
    if (item.type === "service") await restoreService(item.id);
    else await restoreEvent(item.id);
  };

  return {
    items,
    isLoading,
    isError,
    retry: () => {
      setIsError(false);
      setIsLoading(true);
      setReloadKey((key) => key + 1);
    },
    restoreItem,
    isRestoring: isRestoringService || isRestoringEvent,
  };
}
