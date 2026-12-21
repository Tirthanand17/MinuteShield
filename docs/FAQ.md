# MinuteShield FAQ

## Is the reported dollar amount my GitHub invoice?

No. MinuteShield is a preventive estimate for reviewing workflow changes. Actual billed spend can differ because of included minutes, public-repository treatment, enterprise arrangements, taxes, conditional execution, larger runners, self-hosted infrastructure and future pricing changes.

## Does MinuteShield execute code from the pull request?

No. The action fetches changed workflow YAML through GitHub APIs and parses it as data. Its enforcement configuration is loaded from the trusted base revision so a pull request cannot raise its own allowed cost threshold.

## Why does MinuteShield ask for `actions: read`?

When available, recent Actions history lets MinuteShield calibrate workflow frequency and job duration instead of relying only on fallback assumptions. The read-only example also uses `contents: read` and `pull-requests: read` to load workflow files and inspect the changed paths.

## Can I disable the PR comment?

Yes. Set the `comment` input to `false`. The action still exposes numeric outputs and can write the GitHub Actions job summary. The [install example](install-example.yml) disables comments. Enable `comment` and grant `pull-requests: write` for editable PR reports.

## What happens for a brand-new workflow with no history?

MinuteShield uses configured fallback assumptions for run frequency and runtime, then marks the estimate with the limitations implied by sparse history. Once real history exists, later estimates can use that evidence.

## Does it understand matrices?

The [local demo](../README.md#try-a-change-locally) on `main` resolves literal matrix axes in runner labels, applies exclusions and includes, and prices each runner separately. The published v0.1.1 release can miss costs when the runner is a matrix expression.

Runtime expressions, nested values and expansion beyond 256 jobs are approximate. The report on `main` flags partial estimates even when only the base workflow has missing prices. A job with a runtime-only matrix and a known runner is counted once unless other static axes are available.

## Does it price self-hosted or custom runners?

MinuteShield flags runners it cannot price using its standard GitHub-hosted rate table. The built-in rate for `self-hosted` is zero. Set `customRunnerRates` to include your infrastructure costs.

## Why flag macOS jobs?

Standard GitHub-hosted macOS runners have a materially higher per-minute baseline rate than standard Linux runners. The finding is a review prompt, not a command to migrate: Apple builds, signing, simulators and macOS-specific behavior may legitimately require macOS.

## What about public repositories?

GitHub's billing treatment for standard hosted runners differs between public and private repositories. MinuteShield's PR delta is most useful as a relative cost signal for workflow design; teams should interpret the dollar estimate in the context of their account, repository visibility and included usage.

## Can a pull request change `.minuteshield.yml` to bypass policy?

The enforcement policy is loaded from the base revision, not trusted from the proposed pull request, specifically to prevent a PR from raising its own threshold before being evaluated.

## Is there a paid version?

The first release is designed as a free, self-serve Action. Organization-wide policy, fleet-level reporting, budget ownership and central history are potential cloud features only after real usage demonstrates recurring demand.
