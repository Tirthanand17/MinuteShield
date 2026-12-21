# MinuteShield v0.2.0

MinuteShield can now show the cost of adding a second operating system to a test matrix. In the included example, adding macOS to two Linux tests increases the estimate by **$148.80 per month** at eight minutes per job and five runs per day. This comparison uses standard rates. Included minutes, free public runners and skipped jobs can reduce actual charges.

## What changed

- Price each runner in a static matrix and apply exclusions before includes. Recognize mixed-case standard labels and simple literal runner defaults.
- Flag partial results when either workflow has unknown rates or a matrix that cannot be fully expanded.
- Count overlapping daily cron ranges once and use fallback estimates when no runs were observed.
- Compare two workflows in the [offline browser demo](https://github.com/Tirthanand17/MinuteShield/raw/refs/heads/main/examples/MinuteShield.html) or with `npm run demo -- before.yml after.yml`.

## Upgrade from v0.1.1

Once the v0.2.0 tag is available, change the Action step to `uses: Tirthanand17/MinuteShield@v0.2.0`. Inputs, outputs and configuration keys are unchanged.

Corrected estimates can cross existing thresholds. Start with `fail-on-policy: 'false'` and `comment: 'false'` to review the job summary before enabling enforcement. Keep `actions: read`, `contents: read` and `pull-requests: read` for this mode.

[Reproduce four public workflow comparisons](https://github.com/Tirthanand17/MinuteShield/blob/main/docs/public-workflows.md) or [report a result](https://github.com/Tirthanand17/MinuteShield/issues/new?template=field-report.yml).
