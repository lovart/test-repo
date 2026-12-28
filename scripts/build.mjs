import { readFile, writeFile, mkdir } from 'node:fs/promises';

const [html, css, js] = await Promise.all(
  ['src/index.html', 'src/style.css', 'build/studio.js'].map(path => readFile(path, 'utf8'))
);
if (!html.includes('/* CSS */') || !html.includes('/* JS */')) {
  throw new Error('Missing inline asset placeholder');
}
// Keep the page usable from file://, including when the network is offline.
const page = html.replace('/* CSS */', () => css).replace('/* JS */', () => js);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', page);
console.log('Built dist/index.html (%d bytes)', Buffer.byteLength(page));
