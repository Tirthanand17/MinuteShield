# MinuteShield

See how a pull request changes the estimated monthly cost of GitHub Actions. MinuteShield reads workflow YAML, shows which jobs drive the change and can enforce a budget set on the base branch.

[![CI](https://github.com/Tirthanand17/MinuteShield/actions/workflows/ci.yml/badge.svg)](https://github.com/Tirthanand17/MinuteShield/actions/workflows/ci.yml)
[![GitHub Marketplace](https://img.shields.io/badge/GitHub%20Marketplace-MinuteShield-blue?logo=github)](https://github.com/marketplace/actions/minuteshield)

[Marketplace](https://github.com/marketplace/actions/minuteshield) · [Cost calculator](https://tirthanand17.github.io/MinuteShield/) · [FAQ](docs/FAQ.md) · [Contributing](CONTRIBUTING.md)

## Try it without installing anything

**[Download the offline comparison](https://github.com/Tirthanand17/MinuteShield/raw/refs/heads/main/examples/MinuteShield.html)** and open the saved HTML file in a browser. If the browser displays the source, save it as `MinuteShield.html`. Change the minutes or runs per day, or paste two workflow revisions. The comparison runs locally, needs no account and sends no workflow data.

[See four public workflow comparisons](docs/public-workflows.md) · [Share a result or setup problem](https://github.com/Tirthanand17/MinuteShield/issues/new?template=field-report.yml)

The demos run the same estimator as the Action. See the [v0.2.0 upgrade notes](RELEASE_NOTES_V0.2.0.md) for changes that can affect budget thresholds.

## Try a change locally

What happens if you add macOS to a Linux test matrix that runs on Node 22 and 24?

| Workflow | Jobs per run | Estimated monthly cost |
| --- | ---: | ---: |
| [Linux](examples/linux.yml) | 2 | $14.40 |
| [Linux and macOS](examples/cross-platform.yml) | 4 | $163.20 |
| **Change** | **+2** | **+$148.80** |

The extra two jobs cross the default $50 increase limit. The demo assumes eight minutes per job, five runs per day and a 30-day month. At the built-in macOS rate, the added cost is `2 × 8 × 5 × 30 × $0.062 = $148.80`. The comparison uses list prices. Standard hosted runners can be free for public repositories.

With Node.js 24 or later, run the demo on `main`. It reads local files and needs no GitHub token. It never runs the sample jobs.

```bash
git clone https://github.com/Tirthanand17/MinuteShield.git
cd MinuteShield
npm ci
npm run demo
```

Compare your own workflow files with `npm run demo -- before.yml after.yml`. Local comparisons use the default policy and assume no run history. The demo prints the report even when the estimated change crosses a threshold.

## Install the released Action

Save [this example](docs/install-example.yml) as `.github/workflows/minuteshield.yml`. It uses read-only permissions and writes the report to the Actions job summary. Policy findings do not fail the check in this configuration.

```yaml
name: MinuteShield
on:
  pull_request:
    paths:
      - '.github/workflows/**'
permissions:
  contents: read
  actions: read
  pull-requests: read
concurrency:
  group: minuteshield-${{ github.event.pull_request.number }}
  cancel-in-progress: true
jobs:
  cost-guard:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: Tirthanand17/MinuteShield@v0.1.1
        with:
          github-token: ${{ github.token }}
          comment: 'false'
          fail-on-policy: 'false'
```

The example pins `v0.1.1`. For the improved matrix and schedule estimates, use the [v0.2.0 upgrade instructions](RELEASE_NOTES_V0.2.0.md) or pin the exact tested estimator build below. This commit contains the same Action bundle as the v0.2.0 source.

```yaml
- uses: Tirthanand17/MinuteShield@d0c30ec3383fee6eb789002b829ca141f027d5af
```

Keep the `with` inputs from the example above. Review the job summary before enabling enforcement because corrected estimates can cross existing limits.

- To post and update a PR comment, set `comment: 'true'` and grant `pull-requests: write` where allowed.
- To enforce a budget, copy [the example configuration](.minuteshield.yml.example) to `.minuteshield.yml` on the base branch, set the thresholds, then enable `fail-on-policy: 'true'`.
- To change a runner price, set `customRunnerRates` in that configuration. Compare the built-in values with [GitHub's rates](https://docs.github.com/en/billing/reference/actions-runner-pricing).

## Outputs

| Output | Meaning |
|---|---|
| `monthly-delta-usd` | Estimated monthly cost change for the modified workflows |
| `before-monthly-usd` | Estimated monthly cost before the pull request |
| `after-monthly-usd` | Estimated monthly cost after the pull request |
| `findings-count` | Number of cost/reliability findings |

## Estimation model

MinuteShield combines runner USD/minute × rounded historical job duration × matrix copies × estimated runs/day × 30. Recent workflow history is preferred for workflows that already exist on the trusted base branch; new workflows use configured fallback values. Trigger changes can scale historical frequency, and simple cron schedules are evaluated statically.

Actual charges depend on included minutes, repository visibility, skipped jobs, runner type and account pricing.

### Matrix jobs

On `main`, a job using `runs-on: ${{ matrix.os }}` is priced separately for each runner. MinuteShield applies `exclude` before `include` and groups identical runner labels within each job. See [GitHub’s matrix examples](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/run-job-variations).

A **Partial estimate** means at least one side has unpriced runners or a matrix that could not be fully expanded. Known costs still count toward policy. Verify the missing values before interpreting a decrease as savings. Expansion is capped at 256 combinations per job.

### Daily schedules

For a daily cron expression, MinuteShield counts distinct minutes and hours, then multiplies them. For example, `*/10 9-16 * * *` runs six times per hour for eight hours, or 48 times per day. Lists, numeric ranges and steps are supported. Schedules that restrict the day or month, and unsupported expressions, use a rough estimate of one run per day.

When no runs were observed, each side of a workflow change uses the higher of the configured default and the estimated daily schedule. With observed runs, MinuteShield keeps using measured frequency and scales it for trigger changes.

## Security model

MinuteShield avoids executing untrusted PR code. It fetches YAML and workflow history through GitHub APIs and parses the YAML as data only. Policy is loaded from the base SHA so a pull request cannot raise its own allowed cost threshold. The recommended integration uses `pull_request`, not `pull_request_target`.

See [`SECURITY.md`](SECURITY.md) for vulnerability reporting.

## Development

```bash
npm ci
npm run check
```

Run `npm run validate:public` to [check the estimates against pinned public workflow changes](docs/public-workflows.md). This optional command requires network access or local copies. Run `npm run playground` to rebuild the offline HTML from [its source](playground) and the same TypeScript engine used by the Action.

The JavaScript Action bundle is generated into `dist/` with `@vercel/ncc` and committed for release consumption.

## Release history

See [GitHub Releases](https://github.com/Tirthanand17/MinuteShield/releases/latest) for the latest published version and the [changelog](CHANGELOG.md) for upgrade details. The [demo repository](https://github.com/Tirthanand17/MinuteShield-demo) reproduces the v0.1.1 new-workflow fix.

## Contributing

If an estimate looks wrong, [report a reproducible example](https://github.com/Tirthanand17/MinuteShield/issues/new/choose). Include a minimal pair of workflow files, the expected calculation and the version you used. Remove private names, URLs and credentials first. See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks and pull request guidance.

## License

[MIT](LICENSE).
