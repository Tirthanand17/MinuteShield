import { describe, expect, it } from 'vitest';
import { cronRunsPerDay, matrixCopies, parseWorkflow, scheduleRunsPerDay } from '../src/workflow.js';

describe('workflow parsing', () => {
  it('expands static matrices', () => {
    const job = { strategy: { matrix: { node: [20, 22, 24], os: ['ubuntu', 'windows'] } } };
    expect(matrixCopies(job).copies).toBe(6);
  });

  it('accounts for include and exclude', () => {
    const job = { strategy: { matrix: { node: [22, 24], os: ['a', 'b'], exclude: [{ node: 22, os: 'a' }], include: [{ node: 24, os: 'c' }] } } };
    expect(matrixCopies(job).copies).toBe(4);
  });

  it('estimates simple cron frequency', () => {
    expect(cronRunsPerDay('*/30 * * * *')).toBe(48);
    expect(cronRunsPerDay('0 6 * * *')).toBe(1);
    const doc = parseWorkflow('on:\n  schedule:\n    - cron: "*/30 * * * *"\njobs: {}\n');
    expect(scheduleRunsPerDay(doc)).toBe(48);
  });

  it.each([
    ['0,30 9 * * *', 2],
    ['*/10 9,12,15 * * *', 18],
    ['*/10 9-16 * * *', 48],
    ['20/15 * * * *', 72],
    ['*/7 */5 * * *', 45],
    ['0,15-45/15,30 8-10,10 * * *', 12],
    ['5,35 0-23/6 * * *', 8]
  ] as const)('counts the minute and hour combinations for %s', (cron, runs) => {
    expect(cronRunsPerDay(cron)).toBe(runs);
  });

  it.each(['*/0 * * * *', '60 1,2 * * *', '0 24 * * *', '0 9-6 * * *', '0 9-17 * * 1-5'])(
    'keeps the fallback for unsupported schedules such as %s', (cron) => {
      expect(cronRunsPerDay(cron)).toBe(1);
    }
  );
});
