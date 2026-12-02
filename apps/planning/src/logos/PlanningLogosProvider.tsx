/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
  AI_NAVIGATE_EVENT,
  AI_OPEN_APP_EVENT,
  AI_PRINT_EVENT,
  AiChatProvider,
  createCatalog,
  createLogosHost,
  LogosHostProvider,
  LogosRouteProvider,
  LogosSongAdapterProvider,
  PLANNING_HOST_PROFILE,
  performOpenApp,
  resolveHosannaAppOrigin,
  type AiNavigateDetail,
  type AiOpenAppDetail,
  type AiPrintDetail,
  type LogosSongAdapter,
} from "@hosanna/logos-ai";
import { getPersonalSettings, writeThemeCookie } from "@hosanna/auth";
import { usePrint } from "@hosanna/print";
import { useCan } from "@hosanna/ui";
import { aiApi, servicesApi, songsApi } from "@hosanna/workspace-data/api";
import type { Service, ServiceElement } from "@hosanna/workspace-data/types";
import { useEffect, useMemo, type ReactNode } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useAgenda } from "../hooks/useAgenda";
import { useAppNavigate } from "../hooks/useAppNavigate";
import { useServices } from "../hooks/useServices";
import { getAuthAppUrl } from "@hosanna/auth/client";
import { useSync } from "../contexts/SyncContext";
import { useI18n } from "../lib/i18n";
import { getServiceSongs } from "../utils/serviceSongs";

const NOOP_SONGS: LogosSongAdapter = {
  useSong: () => ({ data: null, isLoading: false }),
  useUpdateSong: () => async () => undefined,
};

function PlanningLogosRoute({ children }: { children: ReactNode }) {
  const location = useLocation();
  const params = useParams();

  return (
    <LogosRouteProvider pathname={location.pathname} params={params}>
      {children}
    </LogosRouteProvider>
  );
}

function PlanningLogosActionBridge({ children }: { children: ReactNode }) {
  const { organization } = useAuth();
  const { navigate } = useAppNavigate();
  const { events, categories } = useAgenda();
  const { servicesQuery } = useServices(true);
  const { printEvent, printEvents, printService, printServices } = usePrint();
  const { showToast } = useSync();
  const { t } = useI18n();
  const slugPrefix = organization?.slug ? `/${organization.slug}` : "";

  useEffect(() => {
    const onNavigate = (event: Event) => {
      const detail = (event as CustomEvent<AiNavigateDetail>).detail;
      if (!detail?.kind) return;
      const id = detail.id ?? undefined;

      switch (detail.kind) {
        case "service":
          if (id) navigate(`${slugPrefix}/services/${id}`);
          break;
        case "event": {
          const match = events.find((item) => item.id === id);
          if (match) {
            navigate(
              `${slugPrefix}/events?date=${encodeURIComponent(match.date)}&event=${encodeURIComponent(match.id)}`,
            );
          }
          break;
        }
        case "agenda":
        case "events":
          navigate(`${slugPrefix}/events`);
          break;
        case "calendar":
          navigate(`${slugPrefix}/calendar`);
          break;
        case "services":
          navigate(`${slugPrefix}/services`);
          break;
        case "route":
          if (detail.route) {
            const path = detail.route.startsWith("/") ? detail.route : `/${detail.route}`;
            navigate(path.startsWith(slugPrefix) || !slugPrefix ? path : `${slugPrefix}${path}`);
          }
          break;
        default:
          break;
      }
    };

    const onPrint = (event: Event) => {
      const detail = (event as CustomEvent<AiPrintDetail>).detail;
      if (!detail?.kind || !detail.ids?.length) return;
      const options = detail.options as Parameters<typeof printService>[2];
      const services = servicesQuery.data ?? [];
      void (async () => {
        try {
          if (detail.kind === "service") {
            const matched = detail.ids
              .map((id) => services.find((service) => service.id === id))
              .filter((service): service is Service => service !== undefined);
            if (matched.length === 1) {
              printService(matched[0], await getServiceSongs(matched[0]), options);
            } else if (matched.length > 1) {
              const withSongs = await Promise.all(
                matched.map(async (service) => ({
                  service,
                  songs: await getServiceSongs(service),
                })),
              );
              printServices(withSongs, detail.title, options);
            }
          } else if (detail.kind === "event") {
            const matched = detail.ids
              .map((id) => events.find((item) => item.id === id))
              .filter((item) => item !== undefined);
            if (matched.length === 1) printEvent(matched[0], categories, options);
            else if (matched.length > 1) printEvents(matched, categories, detail.title, options);
          }
        } catch {
          showToast({ type: "error", title: t("ai.chat.confirmError") });
        }
      })();
    };

    const onOpenApp = (event: Event) => {
      const detail = (event as CustomEvent<AiOpenAppDetail>).detail;
      if (!detail?.app) return;

      performOpenApp(detail, {
        resolveOrigin: (id) =>
          resolveHosannaAppOrigin(id, {
            overrides: {
              auth: getAuthAppUrl(),
              planning: typeof window !== "undefined" ? window.location.origin : undefined,
            },
          }),
        navigateSameOrigin: (path) => navigate(path),
        prepareCrossOriginNavigate: ({ url }) => {
          writeThemeCookie(getPersonalSettings().theme);
          return url;
        },
      });
    };

    window.addEventListener(AI_NAVIGATE_EVENT, onNavigate);
    window.addEventListener(AI_PRINT_EVENT, onPrint);
    window.addEventListener(AI_OPEN_APP_EVENT, onOpenApp);
    return () => {
      window.removeEventListener(AI_NAVIGATE_EVENT, onNavigate);
      window.removeEventListener(AI_PRINT_EVENT, onPrint);
      window.removeEventListener(AI_OPEN_APP_EVENT, onOpenApp);
    };
  }, [
    categories,
    events,
    navigate,
    printEvent,
    printEvents,
    printService,
    printServices,
    servicesQuery.data,
    showToast,
    slugPrefix,
    t,
  ]);

  return children;
}

export function PlanningLogosProvider({ children }: { children: ReactNode }) {
  const { t, tc, language, locale } = useI18n();
  const { user, organization } = useAuth();
  const { granted: canUseAi } = useCan("ai.use");
  const { granted: canUpdateService } = useCan("service.update");

  const catalog = useMemo(
    () =>
      createCatalog({
        canUpdate: { song: false, service: canUpdateService },
        handlers: {
          song: {
            get: async (id) => {
              try {
                const song = await songsApi.getSongById(id);
                return {
                  id: song.id,
                  title: song.title,
                  artist: song.artist,
                  content: song.content,
                  song_number: song.song_number,
                  updatedAt: song.updatedAt,
                };
              } catch {
                return null;
              }
            },
            update: async () => {
              throw new Error("Song editing is not available in Planning.");
            },
          },
          service: {
            get: async (id) => {
              try {
                const service = await servicesApi.getServiceById(id);
                return {
                  id: service.id,
                  name: service.name,
                  date: service.date,
                  notes: service.notes,
                  elements: service.elements ?? [],
                  updatedAt: service.updatedAt,
                };
              } catch {
                return null;
              }
            },
            update: async (id, patch) => {
              const current = await servicesApi.getServiceById(id);
              const updatedAt = patch.updatedAt ?? current.updatedAt;
              if (!updatedAt) throw new Error("Service is missing its update version.");

              if (patch.elements) {
                const updated = await servicesApi.updateServiceElements(id, {
                  updatedAt,
                  elements: patch.elements as ServiceElement[],
                });
                if (patch.name !== undefined || patch.notes !== undefined) {
                  await servicesApi.updateService(id, {
                    updatedAt: updated.updatedAt,
                    ...(patch.name !== undefined ? { name: patch.name } : {}),
                    ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
                  });
                }
                return;
              }

              await servicesApi.updateService(id, {
                updatedAt,
                ...(patch.name !== undefined ? { name: patch.name } : {}),
                ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
              });
            },
          },
        },
      }),
    [canUpdateService],
  );

  const host = useMemo(
    () =>
      createLogosHost({
        profile: PLANNING_HOST_PROFILE,
        catalog,
        chat: {
          getSettings: () => aiApi.getSettings(),
          streamChat: (body) => aiApi.streamChat({ ...body, appId: "planning" }),
          confirmAction: (body) => aiApi.confirmAction(body),
        },
        t: t as Parameters<typeof createLogosHost>[0]["t"],
        tc: tc as Parameters<typeof createLogosHost>[0]["tc"],
        language,
        locale,
        userName: user?.name,
        scope: organization?.id && user?.id ? `${organization.id}:${user.id}` : null,
        slugPrefix: organization?.slug ? `/${organization.slug}` : "",
        canUseAi,
        deriveView: (pathname, slugPrefix) => {
          const route = pathname.slice(slugPrefix.length).split("/").filter(Boolean);
          if (route[0] === "services" && route[1]) return "service-editor";
          if (route[0] === "services") return "services-list";
          if (route[0] === "events" || route[0] === "calendar" || route[0] === "agenda") {
            return "agenda";
          }
          return "general";
        },
      }),
    [canUseAi, catalog, language, locale, organization, t, tc, user],
  );

  return (
    <LogosHostProvider value={host}>
      <LogosSongAdapterProvider value={NOOP_SONGS}>
        <AiChatProvider>
          <PlanningLogosRoute>
            <PlanningLogosActionBridge>{children}</PlanningLogosActionBridge>
          </PlanningLogosRoute>
        </AiChatProvider>
      </LogosSongAdapterProvider>
    </LogosHostProvider>
  );
}
