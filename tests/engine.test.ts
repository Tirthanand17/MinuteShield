import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config.js';
import { analyzeWorkflows } from '../src/engine.js';

const base = `
name: CI
on:
  pull_request:
jobs:
  lint:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - run: npm test
`;

const expensive = `
name: CI
on:
  pull_request:
jobs:
  lint:
    runs-on: macos-latest
    timeout-minutes: 10
    steps:
      - run: npm test
`;

const frequentSchedule = `
name: Frequent schedule
on:
  schedule:
    - cron: '*/30 * * * *'
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - run: npm test
`;

describe('analysis engine', () => {
  it('detects a meaningful monthly runner-cost regression', () => {
    const result = analyzeWorkflows(
      [{ path: '.github/workflows/ci.yml', baseText: base, headText: expensive }],
      DEFAULT_CONFIG,
      { '.github/workflows/ci.yml': { runsPerDay: 10, medianJobMinutes: 5, samples: 30 } }
    );
    expect(result.beforeMonthlyUsd).toBeCloseTo(9, 4);
    expect(result.afterMonthlyUsd).toBeCloseTo(93, 4);
    expect(result.monthlyDeltaUsd).toBeCloseTo(84, 4);
    expect(result.policyBreached).toBe(true);
    expect(result.findings.some((f) => f.code === 'macos-runner')).toBe(true);
  });

  it('uses trusted thresholds from config', () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.policy.failMonthlyDeltaUsd = 100;
    const result = analyzeWorkflows(
      [{ path: '.github/workflows/ci.yml', baseText: base, headText: expensive }],
      config,
      { '.github/workflows/ci.yml': { runsPerDay: 10, medianJobMinutes: 5, samples: 30 } }
    );
    expect(result.policyBreached).toBe(false);
  });

  it('ignores PR-only history for a brand-new workflow', () => {
    const result = analyzeWorkflows(
      [{ path: '.github/workflows/new.yml', baseText: null, headText: expensive }],
      DEFAULT_CONFIG,
      { '.github/workflows/new.yml': { runsPerDay: 0.03, medianJobMinutes: 1, samples: 1 } }
    );

    const after = result.workflows[0]?.after;
    expect(after).toBeTruthy();
    if (!after) throw new Error('expected an after estimate for new workflow');

    expect(result.afterMonthlyUsd).toBeCloseTo(74.4, 4);
    expect(after.runsPerDay).toBe(5);
    expect(after.jobs[0]?.estimatedMinutes).toBe(8);
    expect(result.policyBreached).toBe(true);
  });

  it('uses observable cron frequency for a new scheduled workflow', () => {
    const result = analyzeWorkflows(
      [{ path: '.github/workflows/scheduled.yml', baseText: null, headText: frequentSchedule }],
      DEFAULT_CONFIG,
      { '.github/workflows/scheduled.yml': { runsPerDay: 0.03, medianJobMinutes: 1, samples: 1 } }
    );

    const after = result.workflows[0]?.after;
    expect(after).toBeTruthy();
    if (!after) throw new Error('expected an after estimate for scheduled workflow');

    expect(after.runsPerDay).toBe(48);
    expect(after.jobs[0]?.estimatedMinutes).toBe(8);
    expect(result.afterMonthlyUsd).toBeCloseTo(69.12, 4);
  });

  it('flags the cost of a new schedule with multiple minutes in each active hour', () => {
    const headText = frequentSchedule.replace('*/30 * * * *', '*/10 9-16 * * *');
    const result = analyzeWorkflows([{ path: 'schedule.yml', baseText: null, headText }], DEFAULT_CONFIG);

    expect(result.afterMonthlyUsd).toBeCloseTo(69.12);
    expect(result.policyBreached).toBe(true);
    expect(result.findings.some((f) => f.code === 'schedule-high-frequency')).toBe(true);
  });

  it.each([undefined, { samples: 0, runsPerDay: 0 }])(
    'uses schedule estimates on both sides of an edit without observed runs (%j)', (history) => {
      const path = 'schedule.yml';
      const headText = frequentSchedule.replace('*/30', '*/15');
      const result = analyzeWorkflows(
        [{ path, baseText: frequentSchedule, headText }], DEFAULT_CONFIG, history ? { [path]: history } : {}
      );

      expect(result.workflows[0]?.before?.runsPerDay).toBe(48);
      expect(result.workflows[0]?.after?.runsPerDay).toBe(96);
      expect(result.monthlyDeltaUsd).toBeCloseTo(69.12);
      expect(result.policyBreached).toBe(true);
    }
  );

  it('preserves measured frequency scaling when observed runs are available', () => {
    const path = 'schedule.yml';
    const headText = frequentSchedule.replace('*/30', '*/15');
    const result = analyzeWorkflows(
      [{ path, baseText: frequentSchedule, headText }], DEFAULT_CONFIG,
      { [path]: { samples: 20, runsPerDay: 10 } }
    );

    expect(result.workflows[0]?.before?.runsPerDay).toBe(10);
    expect(result.workflows[0]?.after?.runsPerDay).toBe(20);
  });
});
