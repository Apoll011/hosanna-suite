# Feature flags

Staged or unfinished product surfaces are gated with PostHog feature flags through `@hosanna/analytics`. A flag that is missing, disabled, or unavailable keeps its UI hidden.

## Registry

`packages/analytics/src/flags.ts` exports `FEATURE_FLAGS`. Each value is the PostHog flag key, so changing a value is a breaking change for the remote flag.

| Flag key               | Surface                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ccli-reports`         | Auth account navigation: shows the CCLI reports tab only when enabled. The reports page itself remains routed.                                               |
| `service-item-assigne` | Planning service planner: shows assignees on a service item in the item inspector (detail and edit). Responsibility assignees are separate and stay visible. |

## Reading flags

```tsx
import { FEATURE_FLAGS, useFeatureFlagEnabled } from "@hosanna/analytics";

const enabled = useFeatureFlagEnabled(FEATURE_FLAGS.ccliReports);
```

- `useFeatureFlagEnabled(key)` returns `true` only when PostHog resolves the flag to `true`. It is `false` while flags load, when analytics is disabled, and when no consent is stored.
- Use `useFeatureFlag(key)` instead when the flag returns a variant or payload.
- The hooks resolve the client from `AnalyticsProvider`, or from the global client registered with `setGlobalAnalyticsClient`.

## App wiring

Each app owns one analytics client: `apps/auth/lib/analytics/index.ts`, `apps/studio/src/lib/posthog/index.ts`, `apps/planning/src/lib/posthog.ts`. The client initializes PostHog only with a browser, an enabled build, PostHog credentials, and `all` cookie consent. Auth and Planning mount `AnalyticsProvider` around the app tree.

Analytics is disabled in development builds. To exercise flags locally, set the app's PostHog keys plus `NEXT_PUBLIC_POSTHOG_DEV="true"` (Auth) or `VITE_PUBLIC_POSTHOG_DEV="true"` (Planning and Studio), accept all cookies, then enable that person in the PostHog flag.

## Adding a flag

1. Add the PostHog key to `FEATURE_FLAGS`.
2. Gate the UI with `useFeatureFlagEnabled` and keep the off state as the default.
3. Test the off state; e2e specs run without PostHog, so flags are off there.
4. Create the matching PostHog flag before enabling it anywhere.
