# @hosanna/logos-ai

Logos is the shared AI chat UI, streaming client, proposal review, host integration, and mascot for Hosanna web apps.

This is a private workspace package consumed from source. Peer dependencies are `react` 18 or 19, `react-dom` 18 or 19, and `lucide-react` `>=0.400`.

## Host and song adapter

`LogosHost` is plain data and API with no React hooks. Song loading and saving live on a separate `LogosSongAdapter` so proposal UI does not put hooks on the host object.

```tsx
import {
  AiChatDock,
  AiChatProvider,
  LogosHostProvider,
  LogosSongAdapterProvider,
  type LogosHost,
  type LogosSongAdapter,
} from "@hosanna/logos-ai";

export function AppLogos({
  host,
  songs,
  children,
}: {
  host: LogosHost;
  songs: LogosSongAdapter;
  children: React.ReactNode;
}) {
  return (
    <LogosHostProvider value={host}>
      <LogosSongAdapterProvider value={songs}>
        <AiChatProvider>
          {children}
          <AiChatDock />
        </AiChatProvider>
      </LogosSongAdapterProvider>
    </LogosHostProvider>
  );
}
```

Use `createLogosHost` to build the host object. Hosts supply the HTTP chat client, route context, translation functions `t` and `tc`, and a capability profile such as `STUDIO_HOST_PROFILE` or `PLANNING_HOST_PROFILE`. `AUTH_HOST_PROFILE` and `thinHostProfile` are also exported. Studio's implementation is in `apps/studio/src/logos/StudioLogosProvider.tsx`.

Translations are owned by this package. `@hosanna/logos-ai/i18n` provides Portuguese, English, and Spanish dictionaries for chat and shared settings UI; hosts pass their app translation functions and locale.

## Entry points

- `@hosanna/logos-ai`: public UI, host, catalog, tools, actions, bridge, and proposal APIs.
- `@hosanna/logos-ai/host`: host providers, profiles, route and song adapter contexts, and catalog hooks.
- `@hosanna/logos-ai/chat`: `AiChatProvider`, chat hooks, dock, toggle, and command palette actions.
- `@hosanna/logos-ai/proposals`: proposal store, hooks, parsing, diff helpers, and proposal UI.
- `@hosanna/logos-ai/tools`: tool factories, registration, and domain tool creation.
- `@hosanna/logos-ai/mascot`: `LogosMascot` and mascot UI.
- `@hosanna/logos-ai/i18n`: package-owned message dictionaries.
- `@hosanna/logos-ai/styles.css`: mascot and chat styles. `AiChatProvider` imports them when it is used.

## Main exports

- **UI:** `AiChatDock`, `AiChatToggle`, `AiChatProvider`, `useAiChat`, `useAiChatOptional`, `LogosMascot`, `AiServiceProposalPanel`.
- **Host:** `LogosHostProvider`, `LogosRouteProvider`, `LogosSongAdapterProvider`, `useLogosHost`, `useLogosI18n`, `useLogosRoute`, `useHostSong`, `useHostUpdateSong`, `hasCapability`.
- **Catalog:** `createCatalog`, `createHttpCatalog`, `useCatalogResource`, `useCatalogSong`, `useCatalogService`, `useApplyProposal`.
- **Proposals and actions:** `aiProposals`, `useAiProposals`, `useSongProposal`, `useServiceProposal`, `dispatchLogosActions`, `parseToolActions`, `runDeferredOffer`.
- **Events:** `dispatchAiNavigate`, `dispatchAiOpenApp`, `dispatchAiPrint`, `dispatchAiSettingsChanged`, `dispatchLibraryChanged`, `performOpenApp`, `resolveHosannaAppOrigin`, `warmHosannaAppOrigin`.

## Scripts

```bash
pnpm --filter @hosanna/logos-ai typecheck
pnpm --filter @hosanna/logos-ai test
pnpm --filter @hosanna/logos-ai lint
```

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
