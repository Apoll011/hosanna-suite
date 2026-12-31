# @hosanna/chordpro

ChordPro parser, transformation pipeline, formatter, instrument registry, React renderer, diff view, and Ace editor for JavaScript and TypeScript.

The renderer (`ChordProRenderer`) provides a compact metadata header, optional two-column reading layout, sticky section navigation for multi-section songs (`showSectionNav`), and print-compatible output.

## Install

```bash
npm install @hosanna/chordpro
```

Peer dependencies are `react` 19, `react-dom` 19, and `lucide-react`. `ace-builds` and `react-ace` are optional peer dependencies for the Ace editor.

## Entry points

| Entry point                     | Contents                                                                 |
| ------------------------------- | ------------------------------------------------------------------------ |
| `@hosanna/chordpro`             | All public APIs                                                          |
| `@hosanna/chordpro/parser`      | Parser, AST, transformations, transposition, analysis, spelling, linter  |
| `@hosanna/chordpro/renderer`    | `ChordProRenderer`, `ChordRoll`, and diagram components                  |
| `@hosanna/chordpro/editor`      | `Editor`, `ChordFinder`, section helpers, Ace mode, snippets, formatting |
| `@hosanna/chordpro/formatter`   | `formatChordPro` and formatter types                                     |
| `@hosanna/chordpro/instruments` | Instrument profiles and the instrument registry                          |
| `@hosanna/chordpro/diff`        | `ChordProDiffEditor` and the diff engine                                 |
| `@hosanna/chordpro/i18n`        | Portuguese, English, and Spanish lint dictionaries                       |

## Parse and transform

`parseChordPro` returns a `SongAST`. Transformations return new songs without mutating the parsed source:

```ts
import { parseChordPro } from "@hosanna/chordpro/parser";

const song = parseChordPro(source)
  .transpose(2)
  .withCapo(3)
  .simplifyChords(1)
  .removeChords(true)
  .selectVariant("acoustic")
  .instrument("guitar");
```

Available operations include `transpose`, `withCapo`, `simplifyChords`, `removeChords`, `selectVariant`, and `instrument`. `transformSong(parseChordPro(source))` provides the same pipeline as an explicit function.

`analyze()` inspects key, detected key, tempo, chords, sections, lyrics length, tabs, annotations, and variants without changing the song. `getChordProCapabilities()` and `explainChordProDirective()` report support for directives and features.

When you need ChordPro text back while preserving unrelated source, use `transposeChordProSource(source, { toKey: "A" })` or `transposeChordProSource(source, 2)` instead of serializing the AST. Note spelling helpers such as `normalizeChordSpelling`, `transposeKey`, and `transposeChord` use the same key-aware rules as AST transposition and rendering.

## Render

Pass a transformed `SongAST` to `ChordProRenderer`. The renderer does not parse source text or apply transformations:

```tsx
import { parseChordPro } from "@hosanna/chordpro/parser";
import { ChordProRenderer } from "@hosanna/chordpro/renderer";

const song = parseChordPro(source)
  .selectVariant("acoustic")
  .transpose(2)
  .withCapo(3)
  .instrument("guitar");

<ChordProRenderer song={song} showDiagrams />;
```

Instruments are resolved through `instrumentRegistry` from `@hosanna/chordpro/instruments`, so custom instruments work with `ChordProRenderer` and `ChordRoll`.

## Editor, formatting, and review

```tsx
import { Editor } from "@hosanna/chordpro/editor";

<Editor
  value={source}
  onChange={setSource}
  onSave={(nextSource) => save(nextSource)}
  settings={{ theme: "textmate", fontSize: 14, wordWrap: true }}
/>;
```

The editor provides ChordPro syntax support, completion, snippets, diagnostics, transpose controls, and formatting (`Ctrl/Cmd+Shift+F`). `formatChordPro` is also available directly from `@hosanna/chordpro/formatter`.

Pass `proposal` to `Editor` to replace the text editor with an inline diff against the current `value`. Changes are kept or undone individually and only apply when `onAccept` runs. `ChordProDiffEditor` can also be used standalone with `original`, `modified`, `onAccept`, and `onReject`; the diff engine (`computeDiff`, `resolveHunks`, `wordDiff`) is exported from `@hosanna/chordpro/diff`.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](./LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [package license](LICENSE.md) and the [suite contribution guide](../../CONTRIBUTING.md).
