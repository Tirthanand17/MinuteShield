# Changelog

All notable changes to MinuteShield are documented here.

The project follows semantic versioning for public releases.

## Unreleased

## [0.2.0](RELEASE_NOTES_V0.2.0.md)

- Add an offline browser comparison, a workflow feedback form and reproducible checks against four public workflow changes.
- Recognize mixed-case standard runner labels and literal defaults such as `${{ matrix.os || 'ubuntu-latest' }}` when the matrix is static.
- Price static matrix jobs per runner, apply exclusions before includes and flag incomplete estimates on either side of the change.
- Add a local workflow comparison demo and a read-only installation example for the published Action.
- Count daily schedules across minute and hour lists, ranges and steps without double-counting overlaps.
- Use the configured fallback and daily schedule on both sides of a change when no runs were observed.

## [0.1.1] - 2026-09-19

### Fixed

- Brand-new workflows no longer use PR-only execution history for runtime or frequency calibration.
- New workflows now fall back to the configured default runtime and runs/day assumptions instead of being understated by a single fast PR execution.
- New scheduled workflows are never estimated below their statically observable cron frequency.

### Validation

- Added regression coverage for a new macOS workflow whose contaminated PR-only history reported `0.03` runs/day and `1` minute.
- Added regression coverage for a new `*/30 * * * *` scheduled workflow, which must estimate at least `48` runs/day.

## [0.1.0] - 2026-09-19

### Added

- Pull-request GitHub Actions workflow cost estimation.
- Before/after monthly cost delta reporting.
- Standard Linux, Windows, macOS, and ARM runner pricing support.
- Recent workflow/job history calibration with fallback assumptions.
- Static matrix expansion and dynamic-matrix confidence handling.
- Detection for macOS cost exposure, missing job timeouts, missing PR concurrency cancellation, oversized matrices, high-frequency schedules, custom/unpriced runners, and possible push/PR duplication.
- Sticky pull-request comments and GitHub job summaries.
- Base-branch policy enforcement through `.minuteshield.yml`.
- Exact cost outputs for downstream workflows.
- Node 24 production Action bundle.
- Unit tests, CI, and controlled end-to-end pull-request validation.
- Static cost calculator/landing page.

### Security

- Pull-request workflow YAML is parsed as data and is not executed.
- Policy is loaded from the trusted base revision.
- Recommended installation uses least-privilege `GITHUB_TOKEN` permissions.
