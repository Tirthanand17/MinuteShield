import { DEFAULT_CONFIG } from '../src/config.ts';
import { analyzeWorkflows } from '../src/engine.ts';
import { parseWorkflow } from '../src/workflow.ts';
import linux from '../examples/linux.yml';
import crossPlatform from '../examples/cross-platform.yml';

const el = id => document.getElementById(id);
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const form = el('compare');

function read(id, label) {
  const text = el(id).value;
  try {
    const { jobs } = parseWorkflow(text);
    if (!jobs || typeof jobs !== 'object' || Array.isArray(jobs) || !Object.keys(jobs).length) {
      throw new Error('Add a jobs mapping with at least one job.');
    }
    return text;
  } catch (err) {
    throw new Error(`${label} workflow — ${err.message}`);
  }
}

function compare() {
  el('error').hidden = el('results').hidden = true;
  if (!form.reportValidity()) return;
  try {
    const pair = { path: 'workflow.yml', baseText: read('base', 'Before'), headText: read('head', 'After') };
    const config = structuredClone(DEFAULT_CONFIG);
    config.estimation.defaultJobMinutes = el('minutes').valueAsNumber;
    config.estimation.defaultRunsPerDay = el('runs').valueAsNumber;
    const result = analyzeWorkflows([pair], config);
    const { before, after } = result.workflows[0];
    if (!before || !after) throw new Error('Could not estimate both workflows. Check the job definitions.');
    const partial = [before, after].some(side => side.unpricedJobs || side.dynamicMatrixJobs.length);
    el('before').textContent = money.format(before.monthlyUsd);
    el('after').textContent = money.format(after.monthlyUsd);
    const delta = Math.round(result.monthlyDeltaUsd * 100);
    el('delta').textContent = (delta > 0 ? '+' : '') + money.format(delta === 0 ? 0 : delta / 100);
    el('delta').style.color = partial || delta > 0 ? '#ffce8a' : '#84edcc';
    const copies = side => side.jobs.reduce((sum, job) => sum + job.matrixCopies, 0);
    const status = partial ? 'Partial estimate. Check unknown runners or dynamic matrices on both sides.'
      : result.policyBreached ? 'Reaches the default $50 monthly increase limit.' : 'Below the default $50 monthly increase limit.';
    el('status').textContent = `${copies(before)} → ${copies(after)} jobs per run. ${status}`;
    const notes = el('notes');
    notes.replaceChildren();
    for (const finding of result.findings.slice(0, 6)) {
      const item = document.createElement('li');
      item.textContent = (finding.job ? finding.job + ' — ' : '') + finding.message;
      notes.append(item);
    }
    el('results').hidden = false;
  } catch (err) {
    el('error').textContent = err.message;
    el('error').hidden = false;
  }
}

function reset() {
  form.reset();
  el('base').value = linux;
  el('head').value = crossPlatform;
  // Start both editors at the matrix so the changed line is visible on mobile.
  for (const box of [el('base'), el('head')]) {
    const lines = box.value.split('\n').findIndex(line => line.includes('strategy:'));
    box.scrollTop = lines * parseFloat(getComputedStyle(box).lineHeight);
  }
  compare();
}
form.addEventListener('input', () => {
  el('error').hidden = el('results').hidden = true;
});
form.addEventListener('submit', event => { event.preventDefault(); compare(); });
el('swap').onclick = () => {
  [el('base').value, el('head').value] = [el('head').value, el('base').value];
  compare();
};
el('restore').onclick = reset;
reset();
