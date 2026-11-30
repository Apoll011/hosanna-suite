// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { addLoc, analyzeLoc, emptyLoc, isSourceExtension, languageForPath } from "../src/loc.js";

describe("analyzeLoc", () => {
  it("separates code, comments, and blank lines", () => {
    const source = [
      "// header",
      "",
      "const a = 1;",
      "/* block",
      " comment */",
      "const b = 2;",
    ].join("\n");
    const loc = analyzeLoc(source, "typescript", "sample.ts");
    assert.equal(loc.physicalLines, 6);
    assert.equal(loc.codeLines, 2);
    assert.equal(loc.commentLines, 3);
    assert.equal(loc.blankLines, 1);
    assert.equal(loc.mixedLines, 0);
    assert.equal(loc.logicalStatements, 2);
  });

  it("tracks trailing comments as mixed lines", () => {
    const source = "const a = 1; // inline\nconst b = 2;\n";
    const loc = analyzeLoc(source, "typescript", "sample.ts");
    assert.equal(loc.codeLines, 2);
    assert.equal(loc.commentLines, 0);
    assert.equal(loc.mixedLines, 1);
  });

  it("does not treat comment markers inside strings as comments", () => {
    const source = [
      'const url = "https://example.com//path";',
      'const s = "/* not a comment */";',
    ].join("\n");
    const loc = analyzeLoc(source, "typescript", "sample.ts");
    assert.equal(loc.codeLines, 2);
    assert.equal(loc.commentLines, 0);
    assert.equal(loc.mixedLines, 0);
  });

  it("does not treat comment markers inside template literals as comments", () => {
    const source = ["const block = `", "  // inside template", "  /* still inside */", "`;"].join(
      "\n",
    );
    const loc = analyzeLoc(source, "typescript", "sample.ts");
    assert.equal(loc.codeLines, 4);
    assert.equal(loc.commentLines, 0);
    assert.equal(loc.logicalStatements, 1);
  });

  it("does not treat comment markers inside regular expressions as comments", () => {
    const source = "const pattern = /https?:\\/\\//g;\nconst b = 2;\n";
    const loc = analyzeLoc(source, "typescript", "sample.ts");
    assert.equal(loc.codeLines, 2);
    assert.equal(loc.commentLines, 0);
  });

  it("handles JSX text and attributes", () => {
    const source = [
      "export function View() {",
      "  return (",
      '    <div className="x">',
      "      Hello world",
      "    </div>",
      "  );",
      "}",
    ].join("\n");
    const loc = analyzeLoc(source, "tsx", "view.tsx");
    assert.equal(loc.physicalLines, 7);
    assert.equal(loc.codeLines, 7);
    assert.equal(loc.commentLines, 0);
    assert.equal(loc.blankLines, 0);
    assert.equal(loc.logicalStatements, 2);
  });

  it("counts logical statements separately from physical lines", () => {
    const source = ["export const a = 1;", "export const b = 2;", "", "export const c = 3;"].join(
      "\n",
    );
    const loc = analyzeLoc(source, "typescript", "sample.ts");
    assert.equal(loc.codeLines, 3);
    assert.equal(loc.logicalStatements, 3);
  });

  it("counts empty input as zero lines", () => {
    assert.deepEqual(analyzeLoc("", "typescript", "empty.ts"), emptyLoc());
  });

  it("counts a single line without trailing newline once", () => {
    const loc = analyzeLoc("const a = 1;", "typescript", "sample.ts");
    assert.equal(loc.physicalLines, 1);
    assert.equal(loc.codeLines, 1);
  });

  it("counts multi-line block comments only as comments", () => {
    const source = ["/**", " * Docs", " */", "export const a = 1;"].join("\n");
    const loc = analyzeLoc(source, "typescript", "sample.ts");
    assert.equal(loc.commentLines, 3);
    assert.equal(loc.codeLines, 1);
    assert.equal(loc.mixedLines, 0);
  });
});

describe("addLoc", () => {
  it("sums every counter", () => {
    const a = analyzeLoc("const a = 1;\n\n// note\n", "typescript", "a.ts");
    const b = analyzeLoc("const b = 2;\n", "typescript", "b.ts");
    const total = addLoc(a, b);
    assert.equal(total.physicalLines, a.physicalLines + b.physicalLines);
    assert.equal(total.codeLines, a.codeLines + b.codeLines);
    assert.equal(total.commentLines, a.commentLines + b.commentLines);
    assert.equal(total.blankLines, a.blankLines + b.blankLines);
    assert.equal(total.logicalStatements, a.logicalStatements + b.logicalStatements);
  });
});

describe("source extensions and language", () => {
  it("supports the expected JavaScript and TypeScript extensions", () => {
    for (const extension of ["js", "jsx", "mjs", "cjs", "ts", "tsx", "mts", "cts"]) {
      assert.equal(isSourceExtension(`file.${extension}`), true, extension);
    }
    assert.equal(isSourceExtension("file.css"), false);
    assert.equal(isSourceExtension("file.json"), false);
  });

  it("maps extensions to layout-aware languages", () => {
    assert.equal(languageForPath("a.tsx"), "tsx");
    assert.equal(languageForPath("a.jsx"), "jsx");
    assert.equal(languageForPath("a.mjs"), "javascript");
    assert.equal(languageForPath("a.mts"), "typescript");
  });
});
