import { readFile, readdir } from 'node:fs/promises';
import { transform } from 'esbuild';

for (const name of ['README.md', 'README.zh-CN.md']) {
  const markdown = await readFile(new URL(`../${name}`, import.meta.url), 'utf8');
  for (const match of markdown.matchAll(/\]\(([^)]+)\)/g)) {
    const target = match[1].split('#')[0];
    if (target && !/^(https?:|mailto:)/.test(target)) await readFile(new URL(`../${target}`, import.meta.url));
  }
}
const components = (await readdir(new URL('../', import.meta.url))).filter(path => path.endsWith('.jsx'));
for (const path of ['index.html', ...components, 'study-plan.js', 'assets/app.js']) {
  const source = await readFile(new URL('../' + path, import.meta.url), 'utf8');
  if (path.endsWith('.jsx')) await transform(source, { loader: 'jsx', sourcefile: path });
  if (/AIza[\w-]{20,}|keyPart[12]|GEMINI_API_KEY/.test(source)) {
    throw new Error(path + ' contains a key or legacy key configuration');
  }
}
console.log('JSX compilation, README local links and browser key checks passed.');
