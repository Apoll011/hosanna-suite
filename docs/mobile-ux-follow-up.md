# Mobile and tablet UX checklist

This checklist tracks responsive usability across Planning and Studio. A control is not considered fixed just because it has a smaller class at a breakpoint: the workflow must remain discoverable, touch-operable, and usable without horizontal page scrolling.

## Shared workspace shell

- [x] Use the full phone viewport instead of adding desktop card padding and rounded framing around the entire app.
- [x] Hide the address-bar back button on narrow phones. Browser and Android back continue to use normal route history.
- [x] Hide the breadcrumb container on very narrow phones and reclaim its flex space for menu and actions.
- [x] Keep secondary workspace actions directly visible on the narrowest phones when there is room, with the More menu available at intermediate widths.
- [x] Give narrow phones a compact menu + current-page title + search/primary actions layout, with secondary actions grouped in More.
- [x] Standardize pressed-button view/mode switches through the shared underline control used to match the Events period selector.
- [ ] Verify menu, search, create, AI, sync, inbox, and app switcher combinations at 320, 360, 390, 430, 768, and 1024 CSS pixels.
- [ ] Verify browser back and Android-style browser back from nested routes, dialogs, and workspace overlays.
- [ ] Check safe-area insets, virtual keyboard resizing, focus visibility, and menu placement on iOS Safari and Android Chrome.
- [ ] Check all shared header combinations for wrapping, clipping, and overlapping hit targets in Planning and Studio.
- [ ] Review sidebar drawer, account menu, app switcher, notification inbox, and command palette at phone widths.

## Planning calendar and events

- [x] Restrict phone calendar view choices to Month and Agenda.
- [x] Fall back to Agenda when a saved Day, Week, or Year view is not supported on a phone.
- [x] Keep phone calendar creation as a labeled icon action rather than a full-width button.
- [x] Verify Month and Agenda toolbar controls and content at 320, 360, 390, 430, 768, and 1024 px, plus tablet landscape.
- [ ] Remove or collapse calendar controls that are not useful in each view, without removing their supported workflows.
- [ ] Confirm event selection, editing, assignment, delete, and linked-service navigation work from phone Agenda and Month views.
- [x] Fix and stabilize event creation/editing. Memoize the edit form's initial values so parent rerenders do not reset user edits before submit.
- [x] Check event detail tabs, especially Responsibilities, for label wrapping and content clipping at 320 and 360 pixels. The selected tab and assignment actions remain reachable without page-level horizontal overflow.
- [ ] Check event context menus and assignment dialogs for touch-sized controls and viewport-safe placement.

## Planning service editor

- [x] Keep phone Order and Library as explicit, accessible mode buttons without changing the existing tab semantics.
- [x] Make the phone library a full-content pane with a clear way back to Order.
- [x] Keep reading mode's order strip compact and leave the current item the majority of the viewport.
- [x] Remove phone-only redundant back, drag, and inspector controls where row selection or the item menu provides the same action.
- [x] Move general notes behind a compact phone toolbar action.
- [x] Put service identity and compact icon actions inline on phones, retaining date/time and full status in accessible text and the Event view.
- [x] Verify published draft and print actions match the compact Events control height at 320, 360, 390, and 430 pixels.
- [ ] Check save, add item, notes, reading mode, and AI controls at 320, 360, 390, and 430 pixels.
- [ ] Ensure long service titles and localized status labels do not force action controls onto extra rows.
- [ ] Verify item add menus, item context menus, inspector, song preview, and keyboard opening do not extend beyond the viewport.
- [ ] Verify order editing and item reordering have a touch-accessible alternative to drag.
- [ ] Check order rows and song library cards for dense metadata, truncated labels, and usable action targets.
- [ ] Check the Responsibilities pane when linked and unlinked, with empty and populated assignment states.
- [ ] Verify editing permissions and read-only states still expose clear, non-misleading actions.

## Planning Availability

- [x] Make the page heading and add-blockout action wrap without overflowing on phones.
- [ ] Reduce duplicated heading and filter chrome when the member selector is present.
- [x] Verify the month calendar and blockout list remain available without horizontal overflow in phone portrait, tablet portrait, and tablet landscape.
- [ ] Verify day details, recurrence labels, member names, edit/delete actions, and empty states at 320 and 360 pixels.
- [ ] Avoid large desktop gaps and padding on phones while preserving readable spacing on tablets.
- [ ] Verify blockout editor fields, recurrence controls, and save/delete actions above the on-screen keyboard.

## Studio browsing and editing

- [x] Keep the phone editor pane as the default and provide an explicit editor/preview switch.
- [x] Hide the updated-at table column below large desktop widths.
- [x] Convert overflow-only hover actions to visible actions on coarse pointers.
- [ ] Audit Explorer, Songs, Collections, Trash, Settings, Analytics, and collection detail for desktop padding that wastes phone width.
- [ ] Reduce table cell padding on phones and hide unsupported or low-value columns while retaining essential row actions.
- [ ] Verify folder trees, collection cards, song rows, selection controls, and multi-select actions on touch.
- [x] Verify song editor pane switching and save/print visibility at 320 and 360 pixels without page-level horizontal overflow.
- [ ] Check the song editor formatting toolbar, transpose dialog, and virtual keyboard behavior at 320 and 360 pixels.
- [ ] Verify Studio editor pane switching and preview at phone landscape and tablet widths.
- [ ] Verify context menus and hover-revealed controls are visible and operable without hover on touch devices.

## Logos AI

- [x] Use a full-screen panel below desktop width and a docked panel only at wide desktop widths.
- [x] Increase phone touch targets and account for safe-area insets.
- [ ] Verify opening/closing, focus return, new chat, history, proposal review, and composer behavior at phone and tablet sizes.
- [ ] Check that the panel overlays rather than resizes or clips the active workspace on constrained screens.
- [ ] Verify the keyboard does not obscure the composer or send button.
