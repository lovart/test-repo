import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';

export async function serve(port = 0) {
  const page = await readFile(new URL('../dist/index.html', import.meta.url));
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0];
    if (path !== '/' && path !== '/index.html') {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': page.length
    });
    res.end(page);
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  console.log('Serving %s', url);
  return { server, url };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await serve(Number(process.env.PORT ?? 4173));
}
