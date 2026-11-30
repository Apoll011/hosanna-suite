#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
import { runCli } from "./cli/run.js";

const exitCode = await runCli(process.argv.slice(2), {
  cwd: process.cwd(),
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
  isTTY: Boolean(process.stdout.isTTY),
  columns: process.stdout.columns,
});

process.exitCode = exitCode;
