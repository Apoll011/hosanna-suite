// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  formatAceDocument,
  formatAceSelection,
  registerFormatShortcut,
  type AceCommand,
  type AceEditorLike,
  type AceRangeLike,
} from "../src/formatter/integrations/ace";

interface MockOptions {
  emptySelection?: boolean;
  selectedText?: string;
  range?: AceRangeLike;
}

function createMockEditor(initial: string, options: MockOptions = {}) {
  const state = {
    value: initial,
    replaced: [] as Array<{ range: AceRangeLike; text: string }>,
    setValues: [] as string[],
    moved: [] as Array<{ row: number; column: number }>,
    commands: [] as AceCommand[],
    selectionRanges: [] as AceRangeLike[],
    cursor: { row: 0, column: 1 },
  };

  const lines = () => state.value.split("\n");
  const range: AceRangeLike = options.range ?? {
    start: { row: 0, column: 0 },
    end: { row: 0, column: initial.length },
  };

  const editor: AceEditorLike = {
    getValue: () => state.value,
    setValue: (value: string) => {
      state.value = value;
      state.setValues.push(value);
    },
    getSelectedText: () => options.selectedText ?? "",
    session: {
      getTextRange: () => options.selectedText ?? state.value,
      replace: (replaceRange, text) => {
        state.replaced.push({ range: replaceRange, text });
        state.value = text;
      },
      insert: () => {},
      getDocument: () => ({
        createAnchor: (row: number, column: number) => ({
          row,
          column,
          detach: () => {},
        }),
      }),
      getLine: (row: number) => lines()[row] ?? "",
      getLength: () => lines().length,
    },
    getSelection: () => ({
      getRange: () => range,
      setRange: (next) => {
        state.selectionRanges.push(next);
      },
      isEmpty: () => options.emptySelection ?? false,
    }),
    getCursorPosition: () => state.cursor,
    moveCursorTo: (row, column) => {
      state.moved.push({ row, column });
    },
    commands: {
      addCommand: (command) => {
        state.commands.push(command);
      },
    },
  };

  return { editor, state };
}

describe("formatAceDocument", () => {
  it("returns null for a missing editor", () => {
    assert.equal(formatAceDocument(null), null);
    assert.equal(formatAceDocument(undefined), null);
  });

  it("does not replace the document when nothing changes", () => {
    const { editor, state } = createMockEditor("[C]Hi");
    const result = formatAceDocument(editor);
    assert.ok(result);
    assert.equal(result.changed, false);
    assert.deepEqual(state.replaced, []);
    assert.deepEqual(state.setValues, []);
  });

  it("replaces the whole document and restores the cursor", () => {
    const { editor, state } = createMockEditor("  [C]  hi  ");
    const result = formatAceDocument(editor);
    assert.ok(result);
    assert.equal(result.content, "[C]hi");
    assert.equal(state.value, "[C]hi");
    assert.equal(state.replaced.length, 1);
    assert.deepEqual(state.replaced[0].range, {
      start: { row: 0, column: 0 },
      end: { row: 0, column: 11 },
    });
    assert.deepEqual(state.moved, [{ row: 0, column: 1 }]);
  });

  it("clamps the restored cursor to the new line count", () => {
    const { editor, state } = createMockEditor("\n\n  x  ");
    state.cursor = { row: 2, column: 3 };
    formatAceDocument(editor);
    assert.deepEqual(state.moved, [{ row: 0, column: 3 }]);
  });

  it("falls back to setValue when the session cannot replace", () => {
    const { editor, state } = createMockEditor("[c]x");
    const fallback = { ...editor, session: {} } as unknown as AceEditorLike;
    const result = formatAceDocument(fallback);
    assert.ok(result);
    assert.equal(result.changed, true);
    assert.deepEqual(state.setValues, ["[C]x"]);
  });
});

describe("formatAceSelection", () => {
  it("returns null for a missing editor", () => {
    assert.equal(formatAceSelection(null), null);
  });

  it("falls back to the document when the selection is empty", () => {
    const { editor, state } = createMockEditor("[c]x", { emptySelection: true });
    const result = formatAceSelection(editor);
    assert.ok(result);
    assert.equal(result.changed, true);
    assert.equal(state.replaced.length, 1);
  });

  it("falls back to the document when the selection is whitespace only", () => {
    const { editor, state } = createMockEditor("  [c]x  ", { selectedText: "   " });
    const result = formatAceSelection(editor);
    assert.ok(result);
    assert.equal(result.changed, true);
    assert.equal(state.replaced.length, 1);
  });

  it("replaces only the selected range and restores the selection", () => {
    const range: AceRangeLike = {
      start: { row: 1, column: 2 },
      end: { row: 1, column: 6 },
    };
    const { editor, state } = createMockEditor("[c]x\n  [c]x  ", {
      selectedText: "[c]x",
      range,
    });
    const result = formatAceSelection(editor);
    assert.ok(result);
    assert.equal(result.content, "[C]x");
    assert.deepEqual(state.replaced[0].range, range);
    assert.deepEqual(state.selectionRanges, [
      { start: { row: 1, column: 2 }, end: { row: 1, column: 6 } },
    ]);
  });

  it("computes a multi-line selection end from the formatted content", () => {
    const range: AceRangeLike = {
      start: { row: 0, column: 0 },
      end: { row: 0, column: 8 },
    };
    const { editor, state } = createMockEditor("[c]a\n[c]b", {
      selectedText: "[c]a\n[c]b",
      range,
    });
    formatAceSelection(editor);
    assert.deepEqual(state.selectionRanges, [
      { start: { row: 0, column: 0 }, end: { row: 1, column: 4 } },
    ]);
  });

  it("keeps the cursor when selection restoration throws", () => {
    const { editor } = createMockEditor("[c]x", { selectedText: "[c]x" });
    editor.getSelection = () => ({
      getRange: () => ({
        start: { row: 0, column: 0 },
        end: { row: 0, column: 4 },
      }),
      setRange: () => {
        throw new Error("selection locked");
      },
      isEmpty: () => false,
    });
    const result = formatAceSelection(editor);
    assert.ok(result);
    assert.equal(result.changed, true);
  });
});

describe("registerFormatShortcut", () => {
  it("ignores missing editors and editors without commands", () => {
    assert.doesNotThrow(() => registerFormatShortcut(null));
    assert.doesNotThrow(() =>
      registerFormatShortcut({} as unknown as AceEditorLike),
    );
  });

  it("registers Ctrl/Cmd+Shift+F and formats through the command", () => {
    const { editor, state } = createMockEditor("[c]x");
    let received: unknown = null;

    registerFormatShortcut(editor, (result) => {
      received = result;
    });

    assert.equal(state.commands.length, 1);
    const command = state.commands[0];
    assert.equal(command.name, "formatChordPro");
    assert.deepEqual(command.bindKey, { win: "Ctrl-Shift-F", mac: "Cmd-Shift-F" });

    command.exec(editor);
    assert.ok(received);
    assert.equal(state.value, "[C]x");
  });

  it("runs the command without a result callback", () => {
    const { editor, state } = createMockEditor("[c]x");
    registerFormatShortcut(editor);
    state.commands[0].exec(editor);
    assert.equal(state.value, "[C]x");
  });
});
