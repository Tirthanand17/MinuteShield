import type { Finding, MinuteShieldConfig, WorkflowEstimate } from './types.js';
import { hasEvent, parseWorkflow, scheduleRunsPerDay } from './workflow.js';

function boolCancelInProgress(concurrency: unknown): boolean {
  if (!concurrency) return false;
  if (typeof concurrency === 'object' && !Array.isArray(concurrency)) {
    return (concurrency as Record<string, unknown>)['cancel-in-progress'] === true;
  }
  return false;
}

export function inspectWorkflow(
  path: string,
  text: string,
  estimate: WorkflowEstimate,
  config: MinuteShieldConfig
): Finding[] {
  const findings: Finding[] = [];
  let doc: Record<string, any>;
  try {
    doc = parseWorkflow(text);
  } catch (error) {
    return [{
      code: 'yaml-invalid', severity: 'error', workflow: path,
      message: `Workflow could not be parsed: ${error instanceof Error ? error.message : String(error)}`,
      recommendation: 'Fix the workflow YAML before merging.'
    }];
  }

  const jobs = doc.jobs && typeof doc.jobs === 'object' ? doc.jobs as Record<string, Record<string, any>> : {};
  for (const [id, job] of Object.entries(jobs)) {
    if (config.policy.requireTimeoutMinutes && job['timeout-minutes'] == null) {
      findings.push({
        code: 'missing-timeout', severity: 'warning', workflow: path, job: id,
        message: 'Job has no timeout-minutes limit; hung jobs can consume runner minutes until the platform limit.',
        recommendation: 'Set timeout-minutes to a realistic upper bound for this job.'
      });
    }
    const estimates = estimate.jobs.filter(j => j.id === id);
    for (const estimateJob of estimates) {
      const { runner } = estimateJob;
      if (!estimateJob.priced) {
        findings.push({
          code: 'runner-unpriced', severity: 'warning', workflow: path, job: id,
          message: `Runner ${runner} has no known price, so its cost is excluded from the estimate.`,
          recommendation: runner.includes('${{')
            ? 'Check the runner label at runtime or use a literal matrix axis.'
            : `Add a customRunnerRates entry for "${runner}" in .minuteshield.yml.`
        });
        continue;
      }
      if (config.policy.warnOnMacos && runner.toLowerCase().startsWith('macos-')) {
        const finding: Finding = {
          code: 'macos-runner', severity: 'warning', workflow: path, job: id,
          message: `Job uses ${runner}. Standard macOS runners cost more per minute than standard Linux runners.`,
          recommendation: 'Keep macOS only when the job genuinely requires Apple tooling or macOS behavior.'
        };
        finding.estimatedMonthlyUsd = estimateJob.costPerRunUsd * estimate.runsPerDay * 30;
        findings.push(finding);
      }
      if (config.policy.warnOnWindows && runner.toLowerCase().startsWith('windows-')) {
        const finding: Finding = {
          code: 'windows-runner', severity: 'info', workflow: path, job: id,
          message: `Job uses ${runner}, which costs more per minute than standard Linux.`,
          recommendation: 'Use Linux for platform-neutral tasks when practical.'
        };
        finding.estimatedMonthlyUsd = estimateJob.costPerRunUsd * estimate.runsPerDay * 30;
        findings.push(finding);
      }
    }
    const copies = estimates.reduce((sum, j) => sum + j.matrixCopies, 0);
    if (copies > config.policy.maxMatrixJobs) {
      findings.push({
        code: 'matrix-large', severity: 'warning', workflow: path, job: id,
        message: `MinuteShield estimates ${copies} copies of this job per workflow run.`,
        recommendation: `Reduce redundant matrix combinations or raise maxMatrixJobs intentionally if ${copies} is required.`
      });
    }
    if (estimate.dynamicMatrixJobs.includes(id)) {
      findings.push({
        code: 'matrix-dynamic', severity: 'info', workflow: path, job: id,
        message: 'The matrix uses runtime or unsupported values, or exceeds the 256-job expansion limit.',
        recommendation: 'Treat the dollar estimate as a lower-confidence estimate for this job.'
      });
    }
  }

  if (config.policy.requireConcurrencyCancel && !boolCancelInProgress(doc.concurrency) && hasEvent(doc, 'pull_request')) {
    findings.push({
      code: 'missing-cancel-in-progress', severity: 'warning', workflow: path,
      message: 'PR workflow does not enable concurrency.cancel-in-progress; obsolete runs may continue after a new push.',
      recommendation: 'Add a PR-scoped concurrency group with cancel-in-progress: true.'
    });
  }

  const scheduleDaily = scheduleRunsPerDay(doc);
  if (scheduleDaily > config.policy.maxScheduleRunsPerDay) {
    findings.push({
      code: 'schedule-high-frequency', severity: 'warning', workflow: path,
      message: `Schedules can trigger about ${scheduleDaily.toFixed(1)} runs/day, above the configured ${config.policy.maxScheduleRunsPerDay}.`,
      recommendation: 'Reduce cron frequency unless this cadence has a clear operational requirement.'
    });
  }

  if (hasEvent(doc, 'push') && hasEvent(doc, 'pull_request')) {
    findings.push({
      code: 'push-pr-double-trigger', severity: 'info', workflow: path,
      message: 'Workflow listens to both push and pull_request; branches with open PRs can run similar CI twice.',
      recommendation: 'Use branch/path filters or split responsibilities if duplicate validation is unnecessary.'
    });
  }
  return findings;
}
