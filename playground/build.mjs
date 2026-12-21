import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const bundle = await build({
  entryPoints: ['playground/app.js'], platform: 'browser', format: 'iife',
  target: 'es2022', bundle: true, minify: true, write: false, loader: { '.yml': 'text' }
});
const template = await readFile('playground/template.html', 'utf8');
const license = await readFile('node_modules/yaml/LICENSE', 'utf8');
const html = template.replace('<!-- script -->', () => `<script>${bundle.outputFiles[0].text}</script>`)
  .replace('<!-- license -->', () => `<!-- yaml\n${license}\n-->`);
await writeFile('examples/MinuteShield.html', html);
