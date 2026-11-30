# Monorepo metrics

`@hosanna/metrics` is the suite-local CLI for source LOC, test-code ratios, workspace test frameworks, and coverage reports. It discovers pnpm workspaces and JavaScript/TypeScript files, classifies production/test/generated files, then combines source discovery with LCOV or Istanbul coverage records. Reports are available in terminal, HTML, JSON, and CSV formats.

## Recommended run order

Coverage must be generated before a report can show it. The default report does not run tests implicitly.

```bash
# 1. Run supported workspace tests and generate coverage reports.
pnpm metrics:run

# 2. Build the interactive HTML from the reports on disk.
pnpm metrics:html

# 3. Or inspect the same data in the terminal.
pnpm metrics
```

`pnpm metrics:run` is a convenience for `pnpm metrics coverage --run`. It detects supported test runners and executes workspace scripts one at a time. Node's test runner is wrapped by Monocart, which writes LCOV and source-mapped Istanbul JSON from V8 coverage; Node test concurrency defaults to one unless the workspace script configures it. Jest/Vitest and Mocha use their installed coverage providers. Review run status: skipped workspaces have no supported coverage command, and any failed workspace means coverage may be incomplete. The command removes known report files before regenerating them so an old report cannot masquerade as fresh output.

After the coverage run, `pnpm metrics`, `pnpm metrics:coverage`, and `pnpm metrics:html` only read existing reports. Use `pnpm metrics:loc` for source statistics without coverage. Do not expect `pnpm metrics:coverage` to run tests.

## Commands

| Command                 | Behavior                                                                    |
| ----------------------- | --------------------------------------------------------------------------- |
| `pnpm metrics`          | Full LOC and existing coverage report, terminal by default                  |
| `pnpm metrics:loc`      | LOC and test-code analysis only                                             |
| `pnpm metrics:coverage` | Coverage analysis only, reading reports already on disk                     |
| `pnpm metrics:run`      | Run supported workspace tests with coverage, then report coverage           |
| `pnpm metrics:html`     | Full HTML report from existing data, written to `metrics-report/index.html` |

Examples:

```bash
pnpm metrics -- --package @hosanna/cache --run
pnpm metrics -- --package @hosanna/cache --format html --output .metrics/cache.html
pnpm metrics -- --format json --output .metrics/report.json
pnpm metrics -- --format csv --output .metrics/files.csv
pnpm metrics -- --exclude '**/*.stories.*' --verbose
```

The root `pnpm` scripts pass options after `--`. `--package` is repeatable and accepts comma-separated workspace names. Formats are `terminal`, `html`, `json`, and `csv`. `--output` may be a file path or a directory. Config defaults and repo-specific overrides are in `hosanna-metrics.config.json`.

## How to read the analytics

### Coverage vs test-code ratio

The test-code-to-production-code ratio compares test LOC with production LOC. It is not coverage and should not be read as a quality score by itself.

Coverage percentages come from executable units recorded during a test run. Totals are weighted from the sum of covered and total units. If a file is absent from the coverage report, it is unmeasured, not zero coverage. The summary discloses both the number of measured production files and measured production LOC.

### File evidence

The production file explorer labels each file as:

- **Measured by test run:** a coverage record was matched to the production file. The detail panel shows counters, covered/uncovered lines where available, and line hit counts.
- **Direct test link:** no coverage record was found, but a test file imports or filename-matches the production file.
- **No direct evidence:** neither signal was found.

This evidence is intentionally split. Import matching cannot prove execution, while a coverage hit proves execution during the suite run but cannot identify which test caused it. Standard LCOV and aggregate Istanbul reports do not retain that per-test relationship. The CLI does not claim individual test attribution.

Monocart converts V8 ranges to source-mapped statement, function, and branch counters. These are independent provider-reported counters, not line totals relabeled as statements. The report shows uncovered entries with source locations.

Istanbul is an instrumentation/reporting ecosystem, not a test runner. Metrics reads Istanbul JSON when present; `metrics:run` uses Monocart for Node tests without changing the workspace's test framework.

`--format agent` produces a machine-oriented JSON report with ranked coverage and testing gaps, file and workspace evidence, test inventory, uncovered source locations, threshold status, and recommended next actions. Test-file matching is explicitly described as evidence, not proof of assertions.

Click a production file in HTML to inspect its evidence source, metrics, matched test file paths, and line details. LCOV line hit counts are aggregate counts for the whole run, not test names. Istanbul data is shown as covered/uncovered lines, and summary-only reports may omit line-level detail.

### Freshness

Coverage reports are compared against source modification times. When production files changed after the report was written, the report is marked stale and the affected workspace should be rerun. A successful current report is the product of a successful test run, not merely a file that happens to exist.

## Formats and exclusions

Coverage discovery supports LCOV (`lcov.info`) and Istanbul JSON (`coverage-final.json`, `coverage-summary.json`). Test frameworks are detected from workspace scripts and installed providers. Current runner integration supports Node's built-in test runner, Vitest, Jest, and Mocha where a compatible provider is installed. Other scripts are reported as skipped rather than blindly passed coverage flags.

Source discovery respects Git ignore rules and excludes dependency/build output, generated artifacts, declarations, minified files, and configured patterns. The report's JSON model contains the full file/workspace data and can be consumed independently of the HTML UI.
