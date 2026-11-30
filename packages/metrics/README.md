# @hosanna/metrics

Internal CLI for JavaScript/TypeScript LOC, test-to-code statistics, and existing test coverage reports in the Hosanna monorepo. It does not run tests unless `--run` is explicitly supplied.

## Recommended workflow

From the suite root:

```bash
pnpm metrics:run
pnpm metrics:html
```

`metrics:run` runs supported workspace test scripts with coverage enabled and writes coverage reports. It reports skipped and failed workspaces; a failed test run is not a successful coverage run. `metrics:html` reads the reports already on disk and writes `metrics-report/index.html`. Open that file in a browser.

For routine inspection after coverage already exists, use `pnpm metrics` for the terminal summary or `pnpm metrics:html` for the interactive report. Neither command reruns tests. `pnpm metrics:coverage` only reads coverage reports. `pnpm metrics:loc` only analyzes source and does not read coverage.

To limit a run to one workspace:

```bash
pnpm metrics -- --package @hosanna/cache --run
pnpm metrics -- --package @hosanna/cache --format html --output .metrics/cache.html
```

## Coverage and test evidence

- Line, statement, function, and branch percentages use the counters available in LCOV or Istanbul JSON. Totals are weighted by executable units, not by averaging workspace percentages.
- Files absent from coverage reports remain unmeasured, not 0%. The report shows measured file and production LOC scope separately.
- The file explorer shows covered/uncovered line numbers when the report has line-level records. LCOV `DA` records include execution counts; Istanbul data is shown as covered/uncovered lines without implying exact hit counts. Summary-only Istanbul reports may not contain line details.
- Direct test links are inferred from relative imports and filename matching. They are useful navigation clues, not proof that the linked test executed a particular line.
- LCOV and typical Istanbul reports aggregate all tests in a run. They do not retain which named test produced each line/function/branch hit. Per-test attribution requires separately instrumenting and running individual test files, which this CLI does not do.
- Some Node test-runner LCOV files omit statement counters. In that case statement coverage is `n/a`; line hits are not a reliable substitute for statement counters.
- Existing reports are compared with production source file modification times. A report older than source changes is flagged as stale. Rerun the affected tests before relying on its numbers.

See [metrics architecture and CLI guidance](../../docs/architecture/metrics.md) for all commands, formats, filters, and interpretation notes.
