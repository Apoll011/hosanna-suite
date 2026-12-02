/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export { LogosHostProvider, useLogosHost, useLogosI18n } from "./context";
export { LogosRouteProvider, useLogosRoute, type LogosRouteState } from "./route";
export {
  LogosSongAdapterProvider,
  useHostSong,
  useHostUpdateSong,
  useLogosSongAdapter,
} from "./songAdapter";
export {
  AUTH_HOST_PROFILE,
  DEFAULT_MUSIC_APP,
  DEFAULT_PLANNING_APP,
  PLANNING_HOST_PROFILE,
  STUDIO_HOST_PROFILE,
  hasCapability,
  musicAppId,
  planningAppId,
  thinHostProfile,
  type LogosAppId,
  type LogosCapability,
  type LogosHostProfile,
} from "./capabilities";
export { useCatalogSong, useCatalogService, useCatalogUpdateSong } from "./catalog";
export type {
  LogosApi,
  LogosHost,
  LogosService,
  LogosServiceElement,
  LogosSong,
  LogosSongAdapter,
  LogosTc,
  LogosTranslate,
} from "./types";
