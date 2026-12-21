# Checking estimates against public workflow changes

These four public changes test whether MinuteShield counts the jobs a maintainer would expect from a workflow diff. We selected examples that add, remove or replace test environments. Each comparison uses the changed file and its immediate parent revision.

**These projects are test examples. Their appearance here implies no installation, endorsement or observed savings.**

## Results

Each linked cell shows the hand-counted **Linux / Windows / macOS** jobs per run, including non-matrix jobs. Open the links to inspect the exact workflow revisions.

| Project | Change | Before | After | Estimated monthly change |
| --- | --- | ---: | ---: | ---: |
| psf/requests | Add Python 3.14t across three platforms | [9 / 6 / 7](https://github.com/psf/requests/blob/d60f4773b1f5932e2715b2c64b333649edbb405b/.github/workflows/run-tests.yml) | [10 / 7 / 8](https://github.com/psf/requests/blob/eb173bc819c72580deed2d54190d340cc769e529/.github/workflows/run-tests.yml) | +$93.60 |
| pallets/flask | Remove Python 3.10 from the Linux fallback | [11 / 1 / 1](https://github.com/pallets/flask/blob/d73fa1cdcbd8b1465c151db8924ba58b1dd14e35/.github/workflows/tests.yaml) | [10 / 1 / 1](https://github.com/pallets/flask/blob/7689f98403e2c0b0bc8d1031e60f8cff2620e86a/.github/workflows/tests.yaml) | −$7.20 |
| pytest-dev/pytest | Add one Ubuntu test environment | [17 / 10 / 5](https://github.com/pytest-dev/pytest/blob/ffd983d76c93e14bd98923e2f766a932998782c0/.github/workflows/test.yml) | [18 / 10 / 5](https://github.com/pytest-dev/pytest/blob/297f84e23f5321c011c8df65fe2745e8430e93f7/.github/workflows/test.yml) | +$7.20 |
| pypa/sampleproject | Replace Python 3.8 with 3.13 | [5 / 5 / 5](https://github.com/pypa/sampleproject/blob/8603eaf898a2db2c89c36ad6b302f2994700ad6a/.github/workflows/test.yml) | [5 / 5 / 5](https://github.com/pypa/sampleproject/blob/621e4974ca25ce531773def586ba3ed8e736b3fc/.github/workflows/test.yml) | $0.00 |

For Requests, seven Python versions on three platforms produce 21 combinations. One Windows combination is excluded and two Linux jobs run outside the matrix, leaving 22 jobs. Adding an eighth Python version brings the total to 25. The added Linux, Windows and macOS jobs cost `(0.006 + 0.010 + 0.062) × 8 × 5 × 30 = $93.60` at the example rates.

The Flask workflow supplies a default Linux runner when a row omits the operating system. pytest uses an explicit list of combinations. The PyPA example checks that replacing a version without changing the job count or rates produces a zero delta.

## Reproduce the checks

From a checkout of `main` with Node.js 24 or newer, run

```bash
npm ci
npm run validate:public
```

The command downloads eight YAML files from pinned public commits on `raw.githubusercontent.com`. It parses them as data without executing any jobs. No account or token is needed. To run offline, put each file in a directory under its 40-character commit SHA with a `.yml` extension and run `npm run validate:public -- /path/to/directory`.

The [validation script](../examples/validate.mjs) checks the engine against [hand-counted jobs](../examples/public-workflows.json) and an independent cost calculation. An unknown runner, partial matrix, unexpected job count, or cost mismatch fails the command. This network check is separate from the ordinary offline test suite.

## What these numbers mean

Every job is assumed to run for eight minutes, five times per day for 30 days. We use standard Linux x64, Windows and macOS [runner rates](https://docs.github.com/en/billing/reference/actions-runner-pricing). Changing defaults or rates requires reviewing the reference values.

These are controlled comparisons. They do not measure actual runtime, conditional execution, private usage or a project's invoice. Standard hosted runners can be free in public repositories. Four examples cannot establish general accuracy.

## Try your workflow

[Download the offline comparison](https://github.com/Tirthanand17/MinuteShield/raw/refs/heads/main/examples/MinuteShield.html), open it in a browser and paste your two workflow revisions. To help improve the estimates, [share a result or setup problem](https://github.com/Tirthanand17/MinuteShield/issues/new?template=field-report.yml). Only include details you can share publicly.
