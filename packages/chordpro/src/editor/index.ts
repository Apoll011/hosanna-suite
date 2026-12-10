// SPDX-License-Identifier: AGPL-3.0-only
export {
  Editor,
  default as default,
  preloadEditor,
  type EditorDirectiveFocus,
  type EditorProps,
  type EditorProposal,
  type EditorSettings,
} from "./Editor";
export { ChordFinder, type ChordOccurrence } from "./ChordFinder";
export {
  buildSectionWrap,
  countVersesInScope,
  findVersionScopeAt,
  nextVerseLabel,
  offsetFromRowColumn,
  SECTION_LABELS,
  type SectionDefinition,
  type VersionScope,
} from "./sections";
export { registerChordproMode } from "./mode-chordpro";
export { registerChordproSnippets } from "./snippets-chordpro";
export {
  formatAceDocument,
  formatAceSelection,
  registerFormatShortcut,
} from "../formatter/integrations/ace";
