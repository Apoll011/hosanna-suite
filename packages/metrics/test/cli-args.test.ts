// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseCliArgs, USAGE } from "../src/cli/args.js";

describe("parseCliArgs", () => {
  it("defaults to the full report in terminal format", () => {
    const options = parseCliArgs([]);
    assert.equal(options.command, "metrics");
    assert.equal(options.format, null);
    assert.equal(options.run, false);
    assert.equal(options.help, false);
    assert.deepEqual(options.packages, []);
  });

  it("accepts loc and coverage commands", () => {
    assert.equal(parseCliArgs(["loc"]).command, "loc");
    assert.equal(parseCliArgs(["coverage"]).command, "coverage");
  });

  it("rejects unknown commands", () => {
    assert.throws(() => parseCliArgs(["unknown"]), /Unknown command/);
  });

  it("rejects extra positionals", () => {
    assert.throws(() => parseCliArgs(["loc", "extra"]), /Unexpected arguments/);
  });

  it("parses formats and validates them", () => {
    assert.equal(parseCliArgs(["--format", "html"]).format, "html");
    assert.equal(parseCliArgs(["--format=csv"]).format, "csv");
    assert.equal(parseCliArgs(["--format=agent"]).format, "agent");
    assert.throws(() => parseCliArgs(["--format", "xml"]), /Unsupported format/);
  });

  it("accepts the option separator forwarded by pnpm scripts", () => {
    assert.equal(parseCliArgs(["--", "--format", "html"]).format, "html");
  });

  it("splits repeated and comma-separated filters", () => {
    const options = parseCliArgs([
      "--package",
      "@hosanna/cache,@hosanna/ui",
      "--package",
      "@hosanna/auth",
      "--exclude",
      "**/generated/**",
    ]);
    assert.deepEqual(options.packages, ["@hosanna/cache", "@hosanna/ui", "@hosanna/auth"]);
    assert.deepEqual(options.exclude, ["**/generated/**"]);
  });

  it("parses flags and values", () => {
    const options = parseCliArgs([
      "coverage",
      "--run",
      "--verbose",
      "--no-color",
      "--output",
      ".metrics/report.html",
      "--config",
      "metrics.config.json",
      "--fail-under",
      "72.5",
    ]);
    assert.equal(options.command, "coverage");
    assert.equal(options.run, true);
    assert.equal(options.verbose, true);
    assert.equal(options.noColor, true);
    assert.equal(options.output, ".metrics/report.html");
    assert.equal(options.configPath, "metrics.config.json");
    assert.equal(options.failUnder, 72.5);
  });

  it("validates --fail-under range", () => {
    assert.throws(() => parseCliArgs(["--fail-under", "120"]), /from 0 to 100/);
    assert.throws(() => parseCliArgs(["--fail-under", "abc"]), /from 0 to 100/);
  });

  it("supports help and version flags", () => {
    assert.equal(parseCliArgs(["--help"]).help, true);
    assert.equal(parseCliArgs(["-h"]).help, true);
    assert.equal(parseCliArgs(["--version"]).version, true);
    assert.equal(parseCliArgs(["-v"]).version, true);
  });

  it("documents all commands in usage text", () => {
    assert.match(USAGE, /metrics loc/);
    assert.match(USAGE, /--format/);
    assert.match(USAGE, /--run/);
  });
});
