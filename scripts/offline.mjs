import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

async function list(directory) {
  const entries = await readdir(join('out', directory), { withFileTypes: true });
  const paths = await Promise.all(entries.map(entry => {
    const path = directory + '/' + entry.name;
    return entry.isDirectory() ? list(path) : path;
  }));
  return paths.flat();
}

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const manifestPath = 'out/manifest.webmanifest';
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
for (const key of ['id', 'start_url', 'scope']) manifest[key] = basePath + manifest[key];
for (const icon of manifest.icons) icon.src = basePath + icon.src;
await writeFile(manifestPath, JSON.stringify(manifest));

const files = (await list('')).filter(path => !path.endsWith('.map') && !path.startsWith('/404')).sort();
const hash = createHash('sha256');
for (const file of files) hash.update(file).update(await readFile(join('out', file)));
const cache = 'ether-v1-' + hash.digest('hex').slice(0, 16);
const worker = `
const CACHE = ${JSON.stringify(cache)};
const ASSETS = ${JSON.stringify(files)};
const ROOT = new URL(self.registration.scope).pathname;
const URLS = new Set(ASSETS.map(path => ROOT + path.slice(1)));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...URLS].map(url => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('ether-v1-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && url.pathname === ROOT) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(ROOT + 'index.html')).then(response => response || fetch(request)));
    return;
  }
  if (URLS.has(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(response => response || fetch(request)));
  }
});
`;
await writeFile('out/sw.js', worker);
console.log('Offline shell built with ' + files.length + ' files.');
