import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

it('keeps the README and the read-only install example in sync with the Action inputs', () => {
  const example = readFileSync('docs/install-example.yml', 'utf8');
  expect(readFileSync('README.md', 'utf8')).toContain(example.trim());
  const workflow = parse(example);
  const action = parse(readFileSync('action.yml', 'utf8'));
  expect(workflow.permissions).toEqual({ contents: 'read', actions: 'read', 'pull-requests': 'read' });
  const [step] = workflow.jobs['cost-guard'].steps;
  expect(step.uses).toMatch(/^Tirthanand17\/MinuteShield@v\d+\.\d+\.\d+$/);
  expect(step.with).toEqual({
    'github-token': '${{ github.token }}', comment: 'false', 'fail-on-policy': 'false'
  });
  for (const input of Object.keys(step.with)) expect(Object.hasOwn(action.inputs, input)).toBe(true);
});
