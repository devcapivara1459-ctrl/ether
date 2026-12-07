import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const dir = resolve('out');
const port = Number(process.env.PORT ?? 4173);
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith(basePath + '/')) throw new Error('Invalid base path');
    const pathname = decodeURIComponent(url.pathname.slice(basePath.length));
    const file = resolve(dir, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(dir + sep) || !(await stat(file)).isFile()) throw new Error('Invalid path');
    response.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
    response.setHeader('Cache-Control', 'no-cache');
    createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end('Arquivo indisponível');
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + basePath + '/'));
