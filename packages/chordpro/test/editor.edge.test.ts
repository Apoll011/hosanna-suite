// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ChordFinder } from "../src/editor/ChordFinder";
import {
  createChordCompletionCache,
  createChordCompleter,
  isInsideChordBracket,
} from "../src/editor/chordCompletions";
import {
  createDirectiveCompleter,
  createFilteredTextCompleter,
  directiveSuggestionNames,
  filterOutDirectiveLocals,
  isDirectiveCompletionWord,
  normalizeCompletionWord,
} from "../src/editor/directiveCompletions";
import { attachChordProLinter, injectChordProLintStyles } from "../src/editor/lint";
import type { ChordOccurrence } from "../src/editor/ChordFinder";
import type { ChordProDiagnostic } from "../src/parser/linter";

describe("ChordFinder edge cases", () => {
  it("returns no occurrences for empty and chord-free text", () => {
    assert.deepEqual(ChordFinder.getChords(""), []);
    assert.deepEqual(ChordFinder.getChords("Amazing grace"), []);
  });

  it("ranks by count and keeps distinct case variants separate", () => {
    assert.deepEqual(ChordFinder.getChords("[C] [G] [C] [Am] [C] [G] [D]"), [
      { value: "[C]", meta: "3 occurrences", score: 3 },
      { value: "[G]", meta: "2 occurrences", score: 2 },
      { value: "[Am]", meta: "1 occurrence", score: 1 },
      { value: "[D]", meta: "1 occurrence", score: 1 },
    ]);
    assert.deepEqual(ChordFinder.getChords("[c] [C]"), [
      { value: "[c]", meta: "1 occurrence", score: 1 },
      { value: "[C]", meta: "1 occurrence", score: 1 },
    ]);
  });

  it("does not care about line boundaries", () => {
    assert.deepEqual(ChordFinder.getChords("[C]\n[G]"), [
      { value: "[C]", meta: "1 occurrence", score: 1 },
      { value: "[G]", meta: "1 occurrence", score: 1 },
    ]);
  });
});

describe("isInsideChordBracket", () => {
  it("returns false for missing sessions, positions, or brackets", () => {
    assert.equal(isInsideChordBracket(null, { row: 0, column: 0 }), false);
    assert.equal(isInsideChordBracket(undefined, { row: 0, column: 0 }), false);
    assert.equal(isInsideChordBracket({ getLine: () => "[C" }, null), false);
    assert.equal(isInsideChordBracket({ getLine: () => "hello" }, { row: 0, column: 2 }), false);
  });

  it("detects the nearest unclosed opening bracket", () => {
    assert.equal(isInsideChordBracket({ getLine: () => "[C]" }, { row: 0, column: 2 }), true);
    assert.equal(isInsideChordBracket({ getLine: () => "[C]" }, { row: 0, column: 4 }), false);
    assert.equal(isInsideChordBracket({ getLine: () => "[C] [G" }, { row: 0, column: 7 }), true);
  });

  it("treats a negative column as before the first character", () => {
    assert.equal(isInsideChordBracket({ getLine: () => "[C]" }, { row: 0, column: -1 }), true);
  });
});

describe("createChordCompletionCache", () => {
  it("caches per session until a change event bumps the revision", () => {
    const listeners: Array<() => void> = [];
    const session = {
      getLine: () => "[C]",
      on: (_event: "change", listener: () => void) => {
        listeners.push(listener);
      },
    };
    let value = "[C]";
    let reads = 0;
    const editor = {
      session,
      getValue: () => {
        reads += 1;
        return value;
      },
    };
    const cache = createChordCompletionCache();

    assert.deepEqual(cache.get(editor), [{ value: "[C]", meta: "1 occurrence", score: 1 }]);
    assert.deepEqual(cache.get(editor), [{ value: "[C]", meta: "1 occurrence", score: 1 }]);
    assert.equal(reads, 1);
    assert.equal(listeners.length, 1);

    value = "[C] [G]";
    listeners[0]();
    assert.deepEqual(cache.get(editor), [
      { value: "[C]", meta: "1 occurrence", score: 1 },
      { value: "[G]", meta: "1 occurrence", score: 1 },
    ]);
    assert.equal(reads, 2);
  });

  it("scans without caching when there is no session", () => {
    let reads = 0;
    const editor = {
      session: null,
      getValue: () => {
        reads += 1;
        return "[C]";
      },
    };
    const cache = createChordCompletionCache();
    assert.deepEqual(cache.get(editor), [{ value: "[C]", meta: "1 occurrence", score: 1 }]);
    assert.deepEqual(cache.get(editor), [{ value: "[C]", meta: "1 occurrence", score: 1 }]);
    assert.equal(reads, 2);
  });

  it("returns nothing for an editor without getValue", () => {
    const cache = createChordCompletionCache();
    assert.deepEqual(cache.get({} as unknown as { getValue(): string }), []);
  });
});

describe("createChordCompleter", () => {
  function collect(
    completer: ReturnType<typeof createChordCompleter>,
    editor: { getValue(): string } | null,
    session: { getLine(row: number): string } | null,
    column: number,
  ): ChordOccurrence[] {
    let items: ChordOccurrence[] = [];
    completer.getCompletions(editor, session, { row: 0, column }, "", (error, results) => {
      assert.equal(error, null);
      items = results;
    });
    return items;
  }

  it("offers document chords only inside a bracket", () => {
    const completer = createChordCompleter();
    const editor = { getValue: () => "[C][G]" };
    assert.deepEqual(collect(completer, editor, { getLine: () => "[C" }, 2), [
      { value: "[C]", meta: "1 occurrence", score: 1 },
      { value: "[G]", meta: "1 occurrence", score: 1 },
    ]);
    assert.deepEqual(collect(completer, editor, { getLine: () => "x" }, 1), []);
  });

  it("returns no completions for a missing editor", () => {
    const completer = createChordCompleter();
    assert.deepEqual(collect(completer, null, null, 0), []);
  });
});

describe("directive completion helpers", () => {
  it("normalizes incidental braces and casing", () => {
    assert.equal(normalizeCompletionWord(""), "");
    assert.equal(normalizeCompletionWord(" t "), "t");
    assert.equal(normalizeCompletionWord("{title}"), "title");
    assert.equal(normalizeCompletionWord("TITLE"), "title");
    assert.equal(normalizeCompletionWord("{{start_of_verse}}"), "start_of_verse");
  });

  it("recognizes canonical names, long aliases, and start/end blocks", () => {
    assert.equal(isDirectiveCompletionWord("title"), true);
    assert.equal(isDirectiveCompletionWord("{start_of_verse}"), true);
    assert.equal(isDirectiveCompletionWord("sov"), true);
    assert.equal(isDirectiveCompletionWord("end_of_anything"), true);
    assert.equal(isDirectiveCompletionWord("x_custom"), false);
    assert.equal(isDirectiveCompletionWord("hello"), false);
    assert.equal(isDirectiveCompletionWord(""), false);
  });

  it("leaves one-character aliases for lyric completion", () => {
    for (const alias of ["t", "a", "c", "k", "v", "b"]) {
      assert.equal(isDirectiveCompletionWord(alias), false, alias);
    }
  });

  it("filters local completions by value or caption", () => {
    assert.deepEqual(filterOutDirectiveLocals(null), []);
    assert.deepEqual(filterOutDirectiveLocals([]), []);
    assert.deepEqual(
      filterOutDirectiveLocals([
        { value: "title" },
        { caption: "verse" },
        { value: "hello" },
        { value: "sov" },
        { caption: "chorus" },
        { value: "" },
        { value: "x_custom" },
      ]),
      [{ value: "hello" }, { value: "" }, { value: "x_custom" }],
    );
  });

  it("builds a sorted, duplicate-free suggestion list without short aliases", () => {
    const names = directiveSuggestionNames();
    assert.equal(names.every((name, index) => index === 0 || names[index - 1] <= name), true);
    assert.equal(new Set(names).size, names.length);
    assert.equal(names.includes("title"), true);
    assert.equal(names.includes("start_of_verse"), true);
    assert.equal(names.includes("t"), false);
  });
});

describe("directive completers", () => {
  it("suggests directives only inside a directive name", () => {
    const completer = createDirectiveCompleter();
    let results: Array<{ caption: string; value: string; score: number; meta: string }> = [];

    completer.getCompletions(
      null,
      { getLine: () => "{ti" },
      { row: 0, column: 3 },
      "",
      (_error, items) => {
        results = items;
      },
    );
    assert.equal(results.length, directiveSuggestionNames().length);
    assert.deepEqual(results[0], {
      caption: "album",
      value: "album",
      score: 1000,
      meta: "directive",
    });

    completer.getCompletions(
      null,
      { getLine: () => "{title: x" },
      { row: 0, column: 9 },
      "",
      (_error, items) => {
        results = items;
      },
    );
    assert.deepEqual(results, []);

    completer.getCompletions(
      null,
      { getLine: () => "hello" },
      { row: 0, column: 3 },
      "",
      (_error, items) => {
        results = items;
      },
    );
    assert.deepEqual(results, []);
  });

  it("wraps a text completer and filters directive locals", () => {
    const wrapped = createFilteredTextCompleter({
      getCompletions: (_editor, _session, _pos, _prefix, callback) => {
        callback(null, [{ value: "title" }, { value: "grace" }, { value: "sov" }]);
      },
    });

    let results: unknown[] = [];
    wrapped.getCompletions(null, null, null, "", (error, items) => {
      assert.equal(error, null);
      results = items ?? [];
    });
    assert.deepEqual(results, [{ value: "grace" }]);
  });

  it("passes errors through the text completer wrapper", () => {
    const failure = new Error("ace failed");
    const wrapped = createFilteredTextCompleter({
      getCompletions: (_editor, _session, _pos, _prefix, callback) => {
        callback(failure, [{ value: "grace" }]);
      },
    });

    let received: Error | null = null;
    wrapped.getCompletions(null, null, null, "", (error) => {
      received = error;
    });
    assert.equal(received, failure);
  });
});

describe("lint editor integration", () => {
  it("is a no-op without a DOM", () => {
    assert.doesNotThrow(() => injectChordProLintStyles());
  });

  it("applies annotations and markers after the debounce", async () => {
    const annotations: unknown[][] = [];
    const removed: number[] = [];
    const added: Array<{ className: string; kind: string }> = [];
    const diagnostics: ChordProDiagnostic[][] = [];
    const lines = ["[H]", "[C]"];

    const session = {
      setAnnotations: (values: unknown[]) => annotations.push(values),
      removeMarker: (id: number) => removed.push(id),
      addMarker: (range: unknown, className: string, kind: string) => {
        added.push({ className, kind });
        void range;
        return added.length;
      },
      getLine: (row: number) => lines[row] ?? "",
    };

    const ace = {
      require: () => ({
        Range: class {
          constructor(
            public startLine: number,
            public startColumn: number,
            public endLine: number,
            public endColumn: number,
          ) {}
        },
      }),
    };

    const controller = attachChordProLinter(
      ace,
      { session },
      (next) => diagnostics.push(next),
      0,
    );

    controller.lint("[H]\n[C");
    await new Promise((resolve) => setTimeout(resolve, 20));

    assert.equal(diagnostics[0].length, 2);
    assert.deepEqual(annotations[0], [
      { row: 0, column: 0, text: 'Acorde não reconhecido: "H".', type: "warning" },
      { row: 1, column: 0, text: "Acorde não fechado: falta ']'.", type: "error" },
    ]);
    assert.deepEqual(added, [
      { className: "chordpro-lint-warning", kind: "text" },
      { className: "chordpro-lint-error", kind: "text" },
    ]);

    controller.lint("[C]");
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(annotations[1], []);
    assert.deepEqual(removed, [1, 2]);

    controller.dispose();
    assert.deepEqual(annotations[2], []);
  });

  it("tolerates missing ace ranges and missing sessions", async () => {
    const controller = attachChordProLinter(null, {}, undefined, 0);
    controller.lint("[H]");
    await new Promise((resolve) => setTimeout(resolve, 10));
    controller.dispose();

    const sessionless = attachChordProLinter(
      {
        require: () => {
          throw new Error("no range");
        },
      },
      { session: null },
      undefined,
      0,
    );
    sessionless.lint("[H]");
    await new Promise((resolve) => setTimeout(resolve, 10));
    sessionless.dispose();
    assert.ok(true);
  });
});
