import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { build, transform } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

const root = fileURLToPath(new URL('../', import.meta.url));
const target = ['chrome96', 'firefox94', 'safari15.4'];
const assets = join(root, 'assets');
await mkdir(assets, { recursive: true });

await build({
  absWorkingDir: root,
  entryPoints: ['app.jsx'],
  outfile: 'assets/app.js',
  bundle: true,
  minify: true,
  format: 'esm',
  target,
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'eof',
});

const cssPath = join(root, 'styles.css');
const sources = await Promise.all(['styles.css', 'practice.css', 'records.css'].map(file => readFile(join(root, file), 'utf8')));
const css = await postcss([tailwindcss({
  darkMode: 'class',
  content: ['index.html', '*.jsx', 'study-plan.js'].map(path => join(root, path).replaceAll('\\', '/')),
})]).process(sources.join('\n'), { from: cssPath });
const stylesheet = await transform(css.css, { loader: 'css', minify: true, target });
await writeFile(join(assets, 'app.css'), stylesheet.code);

// Ship the licenses with the generated files for static hosts.
const notices = await Promise.all(['react', 'react-dom', 'scheduler', 'lucide-react', 'tailwindcss'].map(async name => {
  const license = await readFile(join(root, 'node_modules', name, 'LICENSE'), 'utf8');
  return name + '\n\n' + license.trim().replace(/\r\n/g, '\n');
}));
await writeFile(join(assets, 'THIRD-PARTY.txt'), notices.join('\n\n-----\n\n') + '\n');
