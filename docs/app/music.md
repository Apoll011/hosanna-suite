# Hosanna Music

**Suite catalog name:** Music. **Current product name and origin:** Hosanna Studio at [studio.hosanna.live](https://studio.hosanna.live).

**Product role:** The authoritative church music library and ChordPro repertoire workspace, with music-focused service setlists and collaboration for worship teams.

**Status:** Live. The suite direction notes that the Music rename is registered in the suite catalog while the product continues to serve from the Studio origin.

## Product vision

Studio gives worship leaders and church staff one shared, portable source for songs, arrangements and music metadata. Musicians access that catalog and their planned repertoire through the mobile Musician app, including offline use on stage.

## Shipped capabilities

- Create, edit, import and export the church's ChordPro song library.
- Organize songs in folders and collections; a song can belong to multiple collections.
- Search and navigate the library, including the command palette.
- Music-focused service setlists with date, title, song order, notes, announcements and Scripture cues.
- Manage teams, roles and permissions so the appropriate people can edit or view.
- Agenda for upcoming gatherings and responsibilities, plus trash/recovery for deleted items.
- Organization settings, onboarding, subscriptions/billing and Logos AI.
- PWA installation and a local demo environment.
- API-backed persistence with local IndexedDB replication.
- Optional arrangements: one chart or several variants per song, including simple key changes.
- Song metadata including original key, tempo, time signature and YouTube link; the Musician app can turn a linked video into a play control.
- Open ChordPro export.
- AI-assisted sheet-music and PDF import where useful.

## Roadmap: music and repertoire

- SongSelect-oriented import paths.
- CCLI reporting based on songs attached to services, using the church's stored license number so setlists do not need to be re-entered for reporting.
- Possible later open-licensed song gallery for churches to import into their own libraries; this is not a public gallery of unrestricted copyrighted songs.

## Integrations

- **Planning:** Planning references song IDs and reads song/catalog data from Music when building the operational service plan.
- **Presenter:** Presenter loads the Planning service order and expands song items into lyric slides using Music's ChordPro sections; it does not maintain a separate plaintext lyric library.
- **Musician mobile app:** Shares the church library and setlists, supports stage charts, transpose, capo, metronome, auto-scroll, annotations and offline sync. Future Presenter hitch-sync can let the app follow the active song and section, with a device-local unlock.
- **Auth / platform:** Uses shared sessions, organizations, roles and permissions, the App Switcher, shared UI and API.
- **AI and MCP:** Logos AI and the API's MCP domain tools can support song/library and service workflows under the user's organization permissions.

## Important exclusions

- Studio is not the owner of event scheduling, volunteer rosters, room bookings or resource allocation; these belong to Planning.
- Studio is not a separate licensing provider. CCLI reporting helps a church report its own usage; it does not mean Hosanna supplies song licences.
- Open ChordPro export and open-licensed imports should preserve portability and licensing clarity.

## Source material

- [apps/studio/README.md — current Studio capabilities](https://github.com/Apoll011/hosanna-suite/blob/main/apps/studio/README.md)
- [docs/FUTURE_DIRECTION.md — Music section and suite boundaries](https://github.com/Apoll011/hosanna-suite/blob/main/docs/FUTURE_DIRECTION.md)
- [Hosanna Musician mobile repository](https://github.com/Apoll011/Hosanna)
