---
name: services-create-edit
description: Create and edit Hosanna service plans with typed elements, real song references, validation, and draft-before-save.
---

# Create and edit services

## Goal

Build or modify worship service plans that validate against Hosanna’s element schema and the church’s real song library.

## When to use

- Prompts `services_create`, `services_edit`, `services_fix`, `services_complete`
- User wants to add/remove/reorder setlist items or non-song elements

## Read first

1. `hosanna://skills/hosanna-safe-data`
2. `hosanna://domain/services`

## Element types

| Type           | Required / typical fields                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `song`         | `id`, `type`, `title`, **`songId`** (UUID in library), optional `variantId` (named version), `duration` (**seconds**), `notes` |
| `welcome`      | `title`, optional `content`, `notes`, `duration` (seconds)                                                                     |
| `scripture`    | `title`, preferably `passage` and/or `content`, `notes`, `duration`                                                            |
| `message`      | `title`, `content`, `notes`, `duration`                                                                                        |
| `announcement` | same pattern as message                                                                                                        |
| `custom`       | `title`, `content`, …                                                                                                          |

Every element may also include optional `assignees` (`memberId?` or `name`, optional `role`, `status`, `notified`). This supports element-level roles such as welcome/prayer, Bible reading, children's presentation, video playback, musical performance, message, and final prayer without creating a responsibility definition. Assign with `services_element_assign` / `services_element_unassign` using `services_get`'s `updatedAt`; reorder with `services_reorder_elements`.

Every element needs a stable unique `id` string (UUID recommended) and contiguous `position` values (0-based). `duration` is always **seconds** (e.g. song ≈ 180–300, message ≈ 1500–2700).

## Critical rule: song references

- Song elements **must** point at a real library song via `songId`
- Discover with `songs_search` / `songs_get` — never invent UUIDs or fake titles as if they were library songs
- Prefer setting `title` to the song’s library title for readability

## Song versions

- A song can define named versions with `{start_of_version: Name}`. Each has a stable id.
- `songs_get` returns them as `song.variants[].id` / `.name`; `services_get` with `expandSongs=true` also includes them.
- To plan a specific version, set the element’s `variantId` to that id. Omit `variantId` to use the default version.
- Never invent a version id. If the user names a version that does not exist, show the available ones and ask.
- `variantId` is the service plan’s chosen version for everyone. The app may still let an individual device switch versions locally; that does not change the plan.

## Tools

| Step            | Tool                                                                                |
| --------------- | ----------------------------------------------------------------------------------- |
| List/get        | `services_search` (metadata only), `services_get` (elements + validation)           |
| Draft (no save) | `services_create_draft`                                                             |
| Edit proposal   | `services_propose_edit`                                                             |
| Validate        | `services_validate`                                                                 |
| Persist         | `services_save` (`create` or `update` + `updatedAt`)                                |
| Assign elements | `services_element_assign`, `services_element_unassign`, `services_reorder_elements` |
| Publish         | `services_save` `draft=false`, or `services_publish` (service + agenda)             |

## Lifecycle

- New services are created as **drafts** (`draft: true`). A draft is not published yet.
- A service is **published** when `draft=false` and `archived=false`.
- Set `draft=false` to publish a draft; `archived` remains a separate flag that wins over draft state.
- `services_search` rows expose `draft` and supports a `draft` filter (`true` → drafts only, `false` → published only).
- Publish or archive only when the user asks; never flip state as part of an unrelated edit.

## Create workflow

1. Gather name, date (`YYYY-MM-DD`), notes, desired flow (welcome → songs → message, etc.).
2. Search the library for each requested song; record ids.
3. Build elements with ids/positions; set song `duration` in **seconds**.
4. `services_create_draft` → `services_validate` (or trust draft validation).
5. Present the draft; after approval `services_save` `mode=create` (pass `draft=false` to publish it right away).

## Edit workflow

1. `services_get` — keep `updatedAt`.
2. Change only what the user asked; preserve unrelated elements.
3. `services_propose_edit` → `services_validate`.
4. Present; `services_save` `mode=update` with `serviceId` + `updatedAt` (add `draft=false` only to publish).

## Fix / complete

- Fix: resolve missing `songId`, bad types, broken ordering; explain each issue.
- Complete: suggest structural gaps (e.g. no welcome) — do not invent scripture text or songs not in the library. Scripture body may be empty unless the user provides passage/text (Studio may fetch Bible text client-side; MCP does not).

## Element assignments and notifications

1. `services_get` returns elements including saved `assignees` and linked agenda events; note `updatedAt`.
2. For linked people use `memberIds` from `members_list` / `me`; for name-only people use `externalNames`.
3. Assign, unassign, or reorder one change at a time with the current `updatedAt`. Stale writes return `CONCURRENT_MODIFICATION` (reload first); duplicates return `DUPLICATE_ASSIGNMENT`. Re-read `services_get` or use the returned verified element/service state.
4. `notify` defaults to false. With `notify: true`, the response reports assignment `saved: true` separately from `notification.status` (`sent` / `partial` / `failed` / `not_requested`). Use `notifications_status` / `notifications_retry` for delivery follow-up.
5. Updating a service with `services_save` and omitting `elements` preserves existing elements and their assignees.
6. Never publish or archive unless the user explicitly asks. `services_publish` requires `clientRequestId` and resumes partial runs; it never recreates a service when retrying.

## Notes storage

Studio stores element notes **inline** on the element JSON. Prefer that over assuming the separate ServiceNote API unless the user specifically needs threaded notes.

## Done when

- `services_validate` reports `ok` (or remaining issues are disclosed)
- All song ids resolve
- User approved before save
