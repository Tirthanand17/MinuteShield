import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config.js';
import { analyzeWorkflows } from '../src/engine.js';
import { renderMarkdown } from '../src/report.js';
import { matrixCopies } from '../src/workflow.js';

const path = '.github/workflows/test.yml';
const baseText = readFileSync('examples/linux.yml', 'utf8');
const headText = readFileSync('examples/cross-platform.yml', 'utf8');

function estimate(matrix: unknown, runner = '${{ matrix.os }}') {
  const doc = { on: 'push', jobs: { test: { 'runs-on': runner, strategy: { matrix } } } };
  return analyzeWorkflows([{ path, baseText: null, headText: JSON.stringify(doc) }], DEFAULT_CONFIG);
}

describe('matrix costs', () => {
  it('prices a real Linux to Linux + macOS change and catches the policy breach', () => {
    const result = analyzeWorkflows([{ path, baseText, headText }], DEFAULT_CONFIG);
    expect(result.beforeMonthlyUsd).toBeCloseTo(14.40);
    expect(result.afterMonthlyUsd).toBeCloseTo(163.20);
    expect(result.monthlyDeltaUsd).toBeCloseTo(148.80);
    expect(result.policyBreached).toBe(true);
    expect(result.findings.map(f => f.code)).toEqual(['macos-runner']);
    expect(result.findings[0]?.estimatedMonthlyUsd).toBeCloseTo(148.80);
    expect(renderMarkdown(result)).toContain('+$148.80');
  });

  it('counts only the rows in an include-only matrix', () => {
    const matrix = { include: [{ os: 'windows-latest' }, { os: 'ubuntu-latest' }] };
    expect(matrixCopies({ strategy: { matrix } }).copies).toBe(2);
    expect(estimate(matrix).afterMonthlyUsd).toBeCloseTo(19.20);
  });

  it('removes every match for partial and overlapping exclusions', () => {
    const matrix = {
      os: ['ubuntu-latest', 'macos-latest'], node: [22, 24, 26],
      exclude: [{ os: 'macos-latest' }, { node: 22 }]
    };
    expect(estimate(matrix).afterMonthlyUsd).toBeCloseTo(14.40);
  });

  it('merges compatible includes and treats extra jobs independently', () => {
    const matrix = {
      animal: ['cat', 'dog'], fruit: ['apple', 'pear'],
      include: [
        { os: 'ubuntu-latest' }, { os: 'windows-latest', animal: 'cat' },
        { fruit: 'banana', os: 'macos-latest' }, { fruit: 'banana', animal: 'cat', os: 'windows-latest' }
      ]
    };
    expect(matrixCopies({ strategy: { matrix } }).copies).toBe(6);
    expect(estimate(matrix).afterMonthlyUsd).toBeCloseTo(124.80);
  });

  it('can add a previously excluded combination back', () => {
    const matrix = { os: ['ubuntu-latest', 'macos-latest'], exclude: [{ os: 'macos-latest' }], include: [{ os: 'macos-latest' }] };
    expect(estimate(matrix).afterMonthlyUsd).toBeCloseTo(81.60);
  });

  it('does not charge a copy when all combinations were excluded', () => {
    expect(estimate({ os: ['windows-latest'], exclude: [{ os: 'windows-latest' }] }).afterMonthlyUsd).toBe(0);
  });

  it('resolves a matrix label in a runner name', () => {
    expect(estimate({ version: ['22.04', '24.04'] }, 'ubuntu-${{ matrix.version }}').afterMonthlyUsd).toBeCloseTo(14.40);
  });

  it('retains known costs and identifies incomplete comparisons', () => {
    const result = estimate({ os: ['ubuntu-latest', 'special-runner'] });
    expect(result.afterMonthlyUsd).toBeCloseTo(7.20);
    expect(result.findings.some(f => f.code === 'runner-unpriced')).toBe(true);
    expect(renderMarkdown(result)).toContain('Partial estimate');
  });

  it('flags runtime-only matrices and leaves expressions unevaluated', () => {
    const result = estimate('${{ fromJSON(needs.prepare.outputs.matrix) }}');
    expect(result.findings.some(f => f.code === 'matrix-dynamic')).toBe(true);
    expect(renderMarkdown(result)).toContain('Partial estimate');
  });

  it('caps oversized matrices and signals the approximation', () => {
    const matrix = { x: Array.from({ length: 50 }, (_, i) => i), y: Array(50).fill('linux') };
    expect(matrixCopies({ strategy: { matrix } })).toEqual({ copies: 256, dynamic: true });
  });
});

describe('runner and report edge cases', () => {
  it('does not guess a rate from the prefix of an unresolved runner', () => {
    const result = estimate({ node: [22] }, 'ubuntu-${{ inputs.image }}');
    expect(result.afterMonthlyUsd).toBe(0);
    expect(result.findings.some(f => f.code === 'runner-unpriced')).toBe(true);
  });

  it('warns about an incomplete base even when the new workflow is fully priced', () => {
    const result = analyzeWorkflows([{
      path, baseText: baseText.replace('ubuntu-latest', 'lab-runner'), headText: baseText
    }], DEFAULT_CONFIG);
    expect(renderMarkdown(result)).toContain('Partial estimate');
  });

  it('groups repeated labels, applies custom rates and checks timeout once per job', () => {
    const config = { ...DEFAULT_CONFIG, customRunnerRates: { 'lab-runner': 0.02 } };
    const text = headText.replace('macos-latest', 'lab-runner').replace('timeout-minutes: 15', '');
    const result = analyzeWorkflows([{ path, baseText: null, headText: text }], config);
    expect(result.workflows[0]?.after?.jobs.map(j => [j.runner, j.matrixCopies])).toEqual([
      ['ubuntu-latest', 2], ['lab-runner', 2]
    ]);
    expect(result.afterMonthlyUsd).toBeCloseTo(62.40);
    expect(result.findings.map(f => f.code)).toEqual(['missing-timeout']);
    expect(renderMarkdown(result)).not.toContain('Partial estimate');
  });

  it('marks a runtime axis partial even with a known runner', () => {
    const result = estimate({ node: '${{ fromJSON(inputs.versions) }}' }, 'ubuntu-latest');
    expect(result.afterMonthlyUsd).toBeCloseTo(7.20);
    expect(renderMarkdown(result)).toContain('Partial estimate');
  });
});

it('reports the reverse change as an estimated savings', () => {
  const result = analyzeWorkflows([{ path, baseText: headText, headText: baseText }], DEFAULT_CONFIG);
  expect(result.monthlyDeltaUsd).toBeCloseTo(-148.80);
  expect(renderMarkdown(result)).toContain('-$148.80');
  expect(result.policyBreached).toBe(false);
});

describe('public workflow patterns', () => {
  const runner = "${{ matrix.os || 'ubuntu-latest' }}";

  it('uses a literal default only on rows without a runner value', () => {
    const result = estimate({ include: [
      { python: '3.14' }, { os: 'windows-latest' }, { os: 'macOS-latest' }
    ] }, runner);
    expect(result.afterMonthlyUsd).toBeCloseTo(93.60);
    expect(result.findings.find(f => f.code === 'macos-runner')?.estimatedMonthlyUsd).toBeCloseTo(74.40);
    expect(result.workflows[0]?.after?.unpricedJobs).toBe(0);
  });

  it('keeps unresolved values unknown even if there is a literal default', () => {
    for (const matrix of ['${{ fromJSON(inputs.config) }}', { os: ['${{ inputs.runner }}'] }]) {
      const result = estimate(matrix, runner);
      expect(result.afterMonthlyUsd).toBe(0);
      expect(renderMarkdown(result)).toContain('Partial estimate');
    }
  });

  it('never treats expressions in a fallback as static labels', () => {
    const result = estimate({ node: [22] }, '${{ matrix.os || inputs.runner }}');
    expect(result.workflows[0]?.after?.unpricedJobs).toBe(1);
  });
});
