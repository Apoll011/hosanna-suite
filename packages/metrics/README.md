# @hosanna/metrics

Internal CLI for JavaScript and TypeScript lines of code, test-to-code statistics, and existing test coverage reports in the Hosanna monorepo. It does not run tests unless `--run` is explicitly supplied.

## Workflow

From the suite root:

```bash
pnpm metrics:run
pnpm metrics:html
```

- `pnpm metrics:run` runs supported workspace test scripts with coverage enabled and writes coverage reports. Node's test runner is wrapped in Monocart, which collects V8 coverage and writes LCOV plus source-mapped Istanbul JSON with statement, function, and branch counters. Skipped and failed workspaces are reported; a failed test run is not a successful coverage run.
- `pnpm metrics:html` reads reports already on disk and writes `metrics-report/index.html`.
- `pnpm metrics` prints the terminal summary without rerunning tests.
- `pnpm metrics:coverage` only reads existing coverage reports.
- `pnpm metrics:loc` only analyzes source.

Limit a run to one workspace:

```bash
pnpm metrics -- --package @hosanna/cache --run
pnpm metrics -- --package @hosanna/cache --format html --output .metrics/cache.html
```

## CLI and configuration

Commands are `metrics`, `loc`, and `coverage`. Common options are `--format terminal|html|json|agent|csv`, `--output`, `--package` (repeatable or comma-separated), `--include`, `--exclude`, `--config`, `--run`, `--fail-under`, `--root`, `--no-color`, and `--verbose`.

`hosanna-metrics.config.json` configures output directory (`metrics-report` by default), terminal format, coverage formats (`lcov` and `istanbul`), low-coverage threshold, thresholds, and exclusions. Supported test runners are Node via Monocart, Vitest, Jest, and Mocha via nyc when installed.

## Reading results

- Totals are weighted by executable units, not by averaging workspace percentages.
- Files absent from coverage reports are unmeasured, not 0%. Measured file and production LOC scope are reported separately.
- Test links are inferred from relative imports and filename matching. They are navigation clues, not proof that a test executed a particular line.
- LCOV and Istanbul reports aggregate all tests in a run and do not attribute hits to individual named tests.
- Reports older than source changes are flagged as stale. Rerun affected tests before relying on their numbers.
- `--format agent` emits a focused JSON artifact with findings, uncovered locations, test evidence, scope, warnings, and threshold status.

See [metrics architecture and CLI guidance](../../docs/architecture/guides/metrics.md) for the full command reference and reporting details.

## License

[![AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](../../LICENSE.md)

Licensed under AGPL-3.0-only. If a modified copy is used over a network, users must be offered its corresponding source code. See the [license](../../LICENSE.md) and [contribution guide](../../CONTRIBUTING.md).
