import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DEFAULT_CONFIG } from '../dist-ts/config.js';
import { analyzeWorkflows } from '../dist-ts/engine.js';
import cases from './public-workflows.json' with { type: 'json' };

// Optional local mirror for offline checks. Inputs are workflow text only.
const mirror = process.argv[2];
async function read(spec, sha) {
  if (mirror) return readFile(join(mirror, sha + '.yml'), 'utf8');
  const url = `https://raw.githubusercontent.com/${spec.name}/${sha}/.github/workflows/${spec.file}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

function verify(side, expected) {
  assert.ok(side, 'Missing workflow estimate');
  assert.equal(side.unpricedJobs, 0, 'Unpriced runner');
  assert.deepEqual(side.dynamicMatrixJobs, []);
  const counts = ['ubuntu-', 'windows-', 'macos-'].map(prefix =>
    side.jobs.filter(job => job.runner.toLowerCase().startsWith(prefix))
      .reduce((sum, job) => sum + job.matrixCopies, 0)
  );
  assert.deepEqual(counts, expected);
  const [linux, windows, mac] = expected;
  const usd = (linux * 0.006 + windows * 0.010 + mac * 0.062) * 8 * 5 * 30;
  assert.equal(side.monthlyUsd.toFixed(2), usd.toFixed(2));
  return usd;
}

for (const spec of cases) {
  try {
    const [baseText, headText] = await Promise.all([read(spec, spec.base), read(spec, spec.head)]);
    const result = analyzeWorkflows([{ path: spec.file, baseText, headText }], DEFAULT_CONFIG);
    const before = verify(result.workflows[0].before, spec.before);
    const after = verify(result.workflows[0].after, spec.after);
    assert.equal(result.monthlyDeltaUsd.toFixed(2), (after - before).toFixed(2));
    console.log(`PASS ${spec.name}   ${before.toFixed(2)} → ${after.toFixed(2)} USD/month`);
  } catch (err) {
    console.error(`FAIL ${spec.name}   ${err.message}`);
    process.exitCode = 1;
  }
}
