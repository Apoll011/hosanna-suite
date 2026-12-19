# Domain rules — Services

- A **service** is a worship plan: `name`, `date`, `notes`, and `elements` (JSON array).
- Lifecycle: new services are **drafts** (`draft: true`). Set `draft: false` to publish; archived services stay archived regardless of draft state. `services_search` rows expose both flags, and `services_save`/`services_publish` create published plans.
- Element types: `welcome`, `scripture`, `message`, `announcement`, `custom`, `song`.
- Song elements **must** include a valid `songId` that exists in the org library.
- Song elements may include `variantId`: the id of a named version declared with `{start_of_version}` in the song's ChordPro. Omit it to use the song's default version. Get valid ids from `songs_get` (`song.variants[].id`) or `services_get` with `expandSongs=true`; never invent one. An unknown `variantId` is reported as a validation warning, not an error.
- `variantId` is the plan's leader version (shared with the team). A performer can still switch versions locally in the app for their device without changing the service plan.
- Ordering uses optional `position` (0-based). Prefer contiguous positions.
- Studio embeds element `notes` in the element JSON. Separate `ServiceNote` API exists but Studio primarily uses embedded notes.
- Soft-delete and subscription write gates match songs.
- MCP workflow: create_draft / propose_edit / plan_suggest → `services_validate` → user approval → `services_save`.
- Do not invent songs that are not in the library; search first with `songs_search` (or `songs_search_lyrics` for plain lyric quotes).
- Each element may carry an optional `assignees` array: `{ id, memberId?, name, role?, status?, notified? }`. Assign linked org members with `memberIds` from `members_list` / `me`, or name-only external people with `externalNames`. This works for any element type (welcome/prayer, Bible reading, children's presentation, video playback, song performance, message, final prayer) without requiring a responsibility definition. The older agenda-event `responsibilities` model remains supported and is separate.
- Element assignment tools: `services_element_assign` (adds assignees), `services_element_unassign` (removes one assignee), `services_reorder_elements` (reorders with `updatedAt` optimistic locking). All verify the saved state from storage and reject duplicates with `DUPLICATE_ASSIGNMENT`; stale `updatedAt` returns `CONCURRENT_MODIFICATION`.
- `services_save` with `elements` omitted preserves existing elements and their assignees. `services_get` returns saved element assignees and linked agenda events (`includeLinkedAgenda`, default true).
- Assigning/saving never implies notification. Pass `notify: true` on `services_element_assign` / `services_element_unassign` to use the platform notification pipeline after save; delivery status is reported separately (`not_requested`, `sent`, `partial`, `failed`) with `dispatchId`. See `hosanna://domain/notifications`.
- Never publish (`draft: false` / `services_publish`) unless the user explicitly asks. `services_publish` is idempotent via `clientRequestId` and resumes partial runs instead of duplicating services.
