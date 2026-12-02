/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getDatabase } from "@hosanna/workspace-data/db";
import type { AgendaEvent } from "@hosanna/workspace-data/types";
import { useEffect, useState } from "react";

type EventState = {
  key: string;
  data: AgendaEvent | null;
  isLoading: boolean;
};

export function useAgendaEvent(id: string | null, organizationId: string | null) {
  const key = `${organizationId ?? ""}:${id ?? ""}`;
  const [state, setState] = useState<EventState>({
    key: "",
    data: null,
    isLoading: false,
  });

  useEffect(() => {
    let isSubscribed = true;
    let subscription: { unsubscribe: () => void } | null = null;

    if (!id) {
      return () => {
        isSubscribed = false;
      };
    }

    void getDatabase()
      .then((db) => {
        if (!isSubscribed) return;
        subscription = db.agendaEvents.findOne(id).$.subscribe((doc) => {
          if (!isSubscribed) return;
          setState({
            key,
            data: doc && !doc.isDeleted ? (doc.toJSON() as AgendaEvent) : null,
            isLoading: false,
          });
        });
      })
      .catch(() => {
        if (isSubscribed) setState({ key, data: null, isLoading: false });
      });

    return () => {
      isSubscribed = false;
      subscription?.unsubscribe();
    };
  }, [id, key]);

  if (state.key !== key) return { data: null, isLoading: Boolean(id) };
  return { data: state.data, isLoading: state.isLoading };
}
