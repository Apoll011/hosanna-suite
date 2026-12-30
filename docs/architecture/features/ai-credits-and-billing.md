# Hosanna AI Credits & Billing

> Imported from Plane. Last updated: 2026-12-29.

**Status:** Product decisions agreed; implementation breakdown tracked by linked work items. This page is the canonical product and technical reference for replacing organisation-managed AI provider credentials with one centrally managed Hosanna AI service.

## 1. Product outcome

Hosanna provides AI as a centrally managed service. Hosanna owns and pays for the OpenAI integration. Organisations consume Hosanna-defined credits through one shared organisation wallet. Every billable AI feature, including chat, tool calls and background operations, uses the same billing and metering path.

- OpenAI is the only supported provider. There are no per-organisation OpenAI accounts, projects or API keys.

- The OpenAI credential is centrally managed by Hosanna and stays server-side.

- Reuse the existing AI configuration, model configuration, enable/disable setting and permission system. Do not build a parallel configuration system.

- Provider/model choices and technical provider costs are not exposed to organisation users.

- All billable AI operations use the same organisation wallet and central metering service.

## 2. Existing Hosanna functionality to preserve

- `ai.use` remains the permission for using AI.

- `ai.manage` remains the permission for organisation-level AI management.

- Keep the existing organisation AI enable/disable control and existing model/configuration controls where they remain relevant.

- Keep the existing server-side AI abstraction and route all billable operations through the new central billing boundary.

- Reuse the existing Better Auth / Stripe organisation billing integration and existing checkout/webhook patterns rather than creating a second subscription system.

## 3. Organisation wallet and credit rules

- Exactly one wallet per organisation. Purchased, subscription, initial and administrator-granted credits all increase the same balance; do not create source-specific sub-wallets.

- Credits are abstract Hosanna-defined units, not euros, dollars or a direct token equivalent.

- Credits never expire. Purchased credits remain available indefinitely. Subscription allowances are added each successful billing period and unused credits carry over indefinitely.

- Grant an initial allowance when an organisation joins, according to centrally configured policy.

- Support fixed one-time credit packages, recurring subscription allowances and manual Hosanna-admin grants/adjustments.

- Do not introduce a separate promotional-credit source or custom purchase amounts.

- One-time top-ups remain available while an organisation has an active subscription.

- Cancellation stops future recurring allowances but does not remove credits already in the wallet.

- Grant recurring allowance only after the relevant subscription payment succeeds.

- No credit refunds. Stripe refunds or chargebacks do not reverse or restore credits already granted. Record payment events for internal support/reconciliation, but do not create credit reversals.

## 4. Usage accounting and charge semantics

- Calculate charges from actual provider-reported usage and the effective centrally managed OpenAI pricing configuration.

- Keep provider cost (for Hosanna accounting) separate from the organisation's abstract credit balance.

- Hosanna centrally configures model pricing (including input, cached input where available, and output rates) and the conversion from provider cost to Hosanna credits. Pricing changes must be versioned/effective-dated so historical usage remains reproducible.

- For a multi-call interaction, persist every individual provider model call and its usage metadata. Present one user-facing interaction and apply one combined credit charge for that interaction.

- Every billable operation, including non-chat and background AI operations, must use the same service.

- Do not charge if no billable usage occurred. If a request partially succeeds and usage is billable, charge the actual usage. Capture usage reported by OpenAI even if the user disconnects.

- For streamed responses, settle after completion or after the server has recovered the final usage. Treat provider errors, timeouts, disconnects and missing usage explicitly; never invent usage or silently double-charge.

- Allow actual settlement to take the wallet negative when actual usage exceeds the available balance. Do not implement credit reservations/holds. Once the balance is negative, block subsequent AI requests until it becomes positive again. A non-positive balance cannot fund a new request.

- Use stable interaction/call identifiers and database uniqueness/transactions so retries, duplicate callbacks and concurrent settlement cannot charge the same usage twice. Negative balances are allowed; duplicate charges are not.

## 5. Spending limits

- Support an organisation daily spending limit, organisation monthly spending limit, per-member monthly spending limit and maximum credits per AI request.

- All limits default to unlimited until an authorised organisation manager configures them.

- Daily limits reset at midnight in the organisation's configured timezone. Monthly limits reset on the first day of each calendar month in that timezone.

- Monthly spending measures gross credits consumed during the period. Purchases, grants and subscription allowances do not reduce the consumption counter.

- Reaching the organisation daily or monthly limit blocks all members. Reaching a member's monthly limit blocks only that member.

- Only users with `ai.manage` can configure organisation/member limits.

- Enforce a maximum charge per AI interaction across all provider calls in that interaction. Use a request budget/token ceiling based on the active pricing configuration where possible; do not silently undercharge actual provider usage.

## 6. Permissions and user experience

- `ai.use`: use AI and view only that member's own usage history.

- `ai.manage`: manage organisation billing, purchase fixed credit packages, manage/change the organisation subscription, configure spending limits, and view organisation totals and per-member usage.

- Hosanna administrators manage global OpenAI pricing, conversion, package catalogue, subscription catalogue, initial grants and manual credit adjustments.

- Organisation-facing usage history shows useful request-level information (date, feature/request type, status and credits charged). Do not clutter the organisation UI with token counts or OpenAI provider costs.

- Hosanna internal administration can inspect provider/model call details, token usage, provider cost, charged credits, payment references, failed settlements and audit history.

- Keep existing AI enablement and role permissions in force in addition to wallet/limit checks.

- Provide clear UI states for low balance, exhausted/negative balance, limit reached, pending payment and temporary OpenAI unavailability.

## 7. Stripe and subscription behaviour

- Use the existing Stripe integration and server-verified webhooks. A checkout success redirect is not proof of payment.

- Webhook processing must be idempotent. A verified successful one-time payment grants the package exactly once.

- Support fixed one-time packages, recurring subscription plans and subscription plan changes from the organisation billing UI.

- Recurring allowances are granted only after successful payment for that billing period, exactly once per invoice/period.

- Failed recurring payments do not grant the period's allowance. Follow existing Stripe subscription/payment state handling.

- Cancellation prevents future allowances but does not claw back existing credits. Refunds/chargebacks do not reverse credits.

- Keep Stripe payment/subscription records linked to ledger entries for audit and reconciliation.

## 8. Data model and integrity

- One organisation wallet/balance.

- An append-only credit ledger for grants, package purchases, subscription allowances, usage charges and manual adjustments. Store exact integer/decimal values; never use floating point for financial/provider-cost calculations.

- Usage interaction records plus individual provider-call records. Store organisation, user, feature/request type, model, input/cached/output usage, provider cost, charged credits, status, timestamps and provider request/response identifiers where available.

- Pricing and credit conversion configuration with effective versions. Store the pricing version used for each usage record.

- Fixed package and subscription catalogue, payment references and idempotency keys for Stripe events.

- Limit configuration and period usage counters that can be recomputed/audited from usage records.

- Use database transactions, constraints and atomic updates for ledger writes, payment grants, usage settlement and idempotency. The ledger is the audit source; cached wallet totals/counters must be reconcilable.

- Do not log prompts or generated content as part of billing telemetry unless a separate feature explicitly requires it.

## 9. Legacy replacement

This is a clean replacement, not a backwards-compatible migration. The old organisation-managed/BYOK provider implementation can be removed. Do not migrate old provider keys, old balances or historical provider billing data, and do not keep the old code operational for compatibility. Preserve only AI settings/instructions and existing functionality that are still part of the current product and are independent of BYOK. Since the AI feature is currently used only by the product owner, no customer-by-customer transition workflow is required.

## 10. Security and operational requirements

- Resolve the active organisation from the authenticated server-side session and verify membership/permissions server-side. Never trust a client-supplied organisation identifier for charging.

- Keep the central OpenAI credential in server-side secrets; never expose it to web/mobile clients or store it in organisation records.

- Do not allow any feature to call OpenAI outside the central metering/billing service.

- Record enough metadata for reconciliation without retaining unnecessary prompt content.

- Provide internal tooling for pricing changes, package/plan management, manual grants/adjustments and usage/payment investigation.

## 11. Delivery and acceptance

- All AI features route through the centrally managed OpenAI service and consume the same organisation wallet.

- All grants and charges are auditable and idempotent; no payment webhook or AI retry can duplicate a grant or charge.

- Actual provider usage is captured per call and charged once per interaction.

- Negative balances are permitted after settlement; subsequent requests are blocked until the balance is positive.

- Limits, permissions, timezone resets, carry-over, cancellation and no-refund rules match this page.

- Organisation users see only the appropriate usage/billing details; Hosanna admins retain technical visibility.

- The old BYOK code path and customer API-key UI are removed.

- Tests cover Stripe webhook retries, subscription periods and plan changes, duplicate AI callbacks, multi-call aggregation, streaming disconnects, partial usage, provider errors, negative balances, limits, permission boundaries and timezone resets.

**Related parent specification:** HOSANNA-375 — Use OpenAI with Hosanna-managed AI credits. The implementation work items will be linked to that ticket and to this page.

## 12. Plane implementation work items

All implementation items are in the **Dec — Suite Foundations** cycle and are tagged for AI/SaaS work. Their modules reflect the owning parts of the existing Hosanna suite; cross-cutting work is assigned to more than one module where appropriate.

- **HOSANNA-474 — Build the central OpenAI gateway and usage metering** (Hosanna Server; urgent). Central OpenAI boundary, per-call usage, per-interaction settlement, streaming and idempotency.

- **HOSANNA-475 — Implement organisation AI wallets and append-only credit ledger** (Hosanna Server; urgent). One wallet per organisation, grants, charges, audit ledger and negative balances.

- **HOSANNA-476 — Add central AI pricing, conversion and credit catalogue administration** (Suite Platform Core + Hosanna Server; high). Versioned OpenAI pricing, credit conversion, fixed packages, plans, initial grants and admin adjustments.

- **HOSANNA-477 — Implement Stripe one-time AI credit package purchases** (Hosanna Auth + Hosanna Server; high). Fixed packages, Checkout and verified idempotent payment grants.

- **HOSANNA-478 — Implement recurring AI subscription allowances and plan management** (Hosanna Auth + Hosanna Server; high). Subscription plans, plan changes, successful-period allowances and cancellation semantics.

- **HOSANNA-479 — Build organisation AI credits, billing and usage history UI** (Hosanna Auth; high). Manager billing experience, member self-history and permission-aware visibility.

- **HOSANNA-480 — Enforce organisation and member AI spending limits** (Hosanna Auth + Hosanna Server; high). Daily/monthly organisation limits, member monthly limits, request cap and timezone resets.

- **HOSANNA-481 — Remove legacy BYOK AI integration and obsolete provider billing code** (Hosanna Auth + Hosanna Server; high). Clean removal with no legacy data migration or compatibility layer.

- **HOSANNA-482 — Add end-to-end AI billing tests, reconciliation and internal support tooling** (Suite Platform Core + Hosanna Server; high). Critical-path tests, internal diagnostics, manual adjustments and reconciliation.

## 13. Dependency order

- **HOSANNA-475** (wallet/ledger) blocks the gateway, purchases, subscriptions, UI and limit enforcement.

- **HOSANNA-476** (pricing/catalogue) blocks gateway settlement and the one-time/recurring purchase flows.

- **HOSANNA-474** (gateway) blocks spending-limit integration, BYOK removal and end-to-end verification.

- **HOSANNA-479** (organisation UI) also blocks final end-to-end verification.

- All nine implementation work items are children of **HOSANNA-375**, are also linked to it with a relates-to relation, and have this page attached.

Implementation may proceed in parallel where dependencies permit. The cycle assignment reflects the existing umbrella ticket's active cycle; reassess scheduling if this scope is not intended for the current cycle.
