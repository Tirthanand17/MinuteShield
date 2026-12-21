import { readFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '../dist-ts/config.js';
import { analyzeWorkflows } from '../dist-ts/engine.js';
import { renderMarkdown } from '../dist-ts/report.js';
import { parseWorkflow } from '../dist-ts/workflow.js';

const args = process.argv.slice(2);
if (args.length !== 0 && args.length !== 2) {
  console.error('Usage: npm run demo [-- before.yml after.yml]');
  process.exit(1);
}

function readExample(file) {
  const text = readFileSync(file, 'utf8');
  const doc = parseWorkflow(text);
  if (!doc.jobs || typeof doc.jobs !== 'object' || Array.isArray(doc.jobs)) {
    throw new Error(`Expected a workflow with jobs in ${file}`);
  }
  return text;
}

try {
  const baseText = readExample(args[0] ?? new URL('./linux.yml', import.meta.url));
  const headText = readExample(args[1] ?? new URL('./cross-platform.yml', import.meta.url));
  const path = args[1] ?? '.github/workflows/test.yml';
  const result = analyzeWorkflows([{ path, baseText, headText }], DEFAULT_CONFIG);
  console.log(renderMarkdown(result));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
