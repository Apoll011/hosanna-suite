// SPDX-License-Identifier: AGPL-3.0-only
import { extname } from "node:path";

import ts from "typescript";

import type { LocStats, SourceLanguage } from "./types.js";

const SOURCE_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
]);

export function isSourceExtension(path: string): boolean {
  return SOURCE_EXTENSIONS.has(extname(path).toLowerCase());
}

export function languageForPath(path: string): SourceLanguage {
  switch (extname(path).toLowerCase()) {
    case ".tsx":
      return "tsx";
    case ".jsx":
      return "jsx";
    case ".js":
    case ".mjs":
    case ".cjs":
      return "javascript";
    default:
      return "typescript";
  }
}

export function analyzeLoc(text: string, language: SourceLanguage, fileName = "source.ts"): LocStats {
  const starts = lineStarts(text);
  const physicalLines = starts.length;
  if (physicalLines === 0) return emptyLoc();

  const lineHasCode = new Array<boolean>(physicalLines).fill(false);
  const lineHasComment = new Array<boolean>(physicalLines).fill(false);
  const variant = language === "tsx" || language === "jsx" ? ts.LanguageVariant.JSX : ts.LanguageVariant.Standard;

  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, variant, text);
  let token = scanner.scan();

  while (token !== ts.SyntaxKind.EndOfFileToken) {
    const start = scanner.getTokenPos();
    const end = scanner.getTextPos();

    if (!isTrivia(token)) {
      markLines(starts, start, end, lineHasCode);
    } else if (isComment(token)) {
      markLines(starts, start, end, lineHasComment);
    }

    token = scanner.scan();
  }

  let codeLines = 0;
  let commentLines = 0;
  let blankLines = 0;
  let mixedLines = 0;

  for (let index = 0; index < physicalLines; index += 1) {
    const hasCode = lineHasCode[index] === true;
    const hasComment = lineHasComment[index] === true;
    const line = lineText(text, starts, index);
    const blank = line.trim().length === 0;

    if (hasCode) {
      codeLines += 1;
      if (hasComment) mixedLines += 1;
    } else if (hasComment) {
      commentLines += 1;
    } else if (blank) {
      blankLines += 1;
    } else {
      codeLines += 1;
    }
  }

  return {
    physicalLines,
    codeLines,
    commentLines,
    blankLines,
    mixedLines,
    logicalStatements: countLogicalStatements(text, language, fileName),
  };
}

export function emptyLoc(): LocStats {
  return {
    physicalLines: 0,
    codeLines: 0,
    commentLines: 0,
    blankLines: 0,
    mixedLines: 0,
    logicalStatements: 0,
  };
}

export function addLoc(a: LocStats, b: LocStats): LocStats {
  return {
    physicalLines: a.physicalLines + b.physicalLines,
    codeLines: a.codeLines + b.codeLines,
    commentLines: a.commentLines + b.commentLines,
    blankLines: a.blankLines + b.blankLines,
    mixedLines: a.mixedLines + b.mixedLines,
    logicalStatements: a.logicalStatements + b.logicalStatements,
  };
}

function scriptKind(language: SourceLanguage): ts.ScriptKind {
  switch (language) {
    case "tsx":
      return ts.ScriptKind.TSX;
    case "jsx":
      return ts.ScriptKind.JSX;
    case "javascript":
      return ts.ScriptKind.JS;
    default:
      return ts.ScriptKind.TS;
  }
}

function countLogicalStatements(text: string, language: SourceLanguage, fileName: string): number {
  try {
    const sourceFile = ts.createSourceFile(
      fileName,
      text,
      ts.ScriptTarget.Latest,
      false,
      scriptKind(language),
    );
    let count = 0;

    const visit = (node: ts.Node): void => {
      if (isCountableStatement(node)) count += 1;
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return count;
  } catch {
    return 0;
  }
}

export function statementStartLines(
  text: string,
  language: SourceLanguage,
  fileName = "source.ts",
): number[] {
  try {
    const sourceFile = ts.createSourceFile(
      fileName,
      text,
      ts.ScriptTarget.Latest,
      false,
      scriptKind(language),
    );
    const lines: number[] = [];

    const visit = (node: ts.Node): void => {
      if (isCountableStatement(node)) {
        lines.push(sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1);
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return lines;
  } catch {
    return [];
  }
}

function isCountableStatement(node: ts.Node): boolean {
  return (
    ts.isStatement(node) &&
    node.kind !== ts.SyntaxKind.Block &&
    node.kind !== ts.SyntaxKind.EmptyStatement
  );
}

function lineStarts(text: string): number[] {
  if (text.length === 0) return [];
  const starts = [0];
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) starts.push(index + 1);
  }
  if (starts.length > 1 && starts[starts.length - 1] === text.length) starts.pop();
  return starts;
}

function lineText(text: string, starts: number[], index: number): string {
  const start = starts[index]!;
  const end = index + 1 < starts.length ? starts[index + 1]! - 1 : text.length;
  return text.slice(start, end).replace(/\r$/, "");
}

function markLines(starts: number[], start: number, end: number, target: boolean[]): void {
  if (starts.length === 0) return;
  const startLine = lineIndexAt(starts, start);
  const endLine = lineIndexAt(starts, Math.max(start, end - 1));
  for (let line = startLine; line <= endLine; line += 1) {
    if (line >= 0 && line < target.length) target[line] = true;
  }
}

function lineIndexAt(starts: number[], position: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (starts[middle]! <= position) low = middle + 1;
    else high = middle - 1;
  }
  return Math.max(0, high);
}

function isTrivia(kind: ts.SyntaxKind): boolean {
  return (
    kind === ts.SyntaxKind.WhitespaceTrivia ||
    kind === ts.SyntaxKind.NewLineTrivia ||
    kind === ts.SyntaxKind.SingleLineCommentTrivia ||
    kind === ts.SyntaxKind.MultiLineCommentTrivia ||
    kind === ts.SyntaxKind.ShebangTrivia ||
    kind === ts.SyntaxKind.ConflictMarkerTrivia
  );
}

function isComment(kind: ts.SyntaxKind): boolean {
  return (
    kind === ts.SyntaxKind.SingleLineCommentTrivia ||
    kind === ts.SyntaxKind.MultiLineCommentTrivia ||
    kind === ts.SyntaxKind.ShebangTrivia ||
    kind === ts.SyntaxKind.ConflictMarkerTrivia
  );
}
