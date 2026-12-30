# Hosanna Presenter

**Product role:** Live service presentation and booth/show control for church services.

**Status:** Confirmed as a dedicated product in `docs/FUTURE_DIRECTION.md`. The planned desktop Operator is native Tauri software; Confidence is its scoped web companion.

## Product vision

Presenter turns the service plan into live audience and booth outputs. Planning and Music prepare the service and its source content; Presenter controls what is shown during the live service. The booth Operator remains authoritative while running, including when offline after synchronization.

## Product surfaces

### 1. Operator (desktop)

- Native Tauri booth application for service run, go-live, outputs, media and live authority.
- Load the Planning service order and expand items into slides or cues.
- Run a service offline after sync; connectivity is needed for synchronization, not for the live run itself.
- Preview local media before going live and control the active output.

### 2. Confidence (web companion)

- Scoped browser companion, not a second Presenter application.
- Show live annotations, current/next cue, clocks, private booth cues and other confidence information.
- May advance only when the booth Operator explicitly allows it.

## Service content

- **Songs:** Lyric slides generated from Music ChordPro sections, with optional Presenter-specific variants.
- **Bible:** Built-in translations, with per-church downloadable packs cached offline.
- **Images:** Library/folder slideshows with simple transitions.
- **Video and audio:** Local media with preview and looping support.
- **Slides:** Hosanna Canvas as the native scene format; PPTX/PDF import can convert into Canvas or a slide grid.
- **Website:** Display a URL for announcements, giving or related pages.
- **Screen share:** Operator or guest sharing into the audience output, LAN-first.
- **Alerts:** Lower thirds and popup overlays for welcomes, names and urgent notices.
- **Timer:** Countdown/count-up on Confidence and optionally Audience, with optional Operator-controlled pad audio.

## Outputs

- **Audience:** Lyrics, Scripture, Canvas slides, media, websites, screen sharing, alerts and live annotation overlays.
- **Confidence:** Current/next cue, clocks, private booth cues, annotations and optional operator-authorized advance.
- **Program feed:** NDI, virtual camera or clean program window for a church's OBS/vMix pipeline.

## Additional live workflows

- Audience annotation from the Confidence companion or Operator; overlays are session-scoped unless saved by the Operator.
- Musician hitch-sync: Presenter publishes the active position; Musician can jump to the active song and follow the matching ChordPro section as lyric slides advance. Local unlock lets a musician leave follow mode without changing booth state.
- Organization access follows the shared church subscription, without a separate per-seat Presenter licence in the current direction.

## Integrations and ownership boundaries

- **Planning:** Supplies the ordered service plan, operational context and service items.
- **Studio / Music:** Supplies song metadata and ChordPro content for lyric slides. Presenter must not maintain a duplicate song/lyrics library.
- **Musician mobile app:** Receives live position through the hitch bus for optional follow mode.
- **Community:** Community publishes sermon video/audio links in Live and Archive. Presenter can expose a program feed to external production software, which the church can use to create its stream.
- **Finance:** A later optional workflow may hand off exported charts/tables for board or in-room financial presentations.
- **Shared platform:** Uses organization identity and permissions. The Operator is the live source of truth; companion clients have scoped capabilities.

## Explicitly separate future idea

**Hosanna Live** is a separate later idea for camera/audio ingest, encoding and distribution to YouTube and the Member app. It is not required for Presenter Operator's offline-first path and should remain decoupled from Presenter.

## Source material

- [docs/FUTURE_DIRECTION.md — Hosanna Presenter and Mobile sections](https://github.com/Apoll011/hosanna-suite/blob/main/docs/FUTURE_DIRECTION.md)
- [Hosanna suite monorepo](https://github.com/Apoll011/hosanna-suite)
