import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { harborAssets } from './src/games/harbor-stack/harborAssets';
import type { Plugin } from 'vite';

export function harborOffline(): Plugin {
  return {
    name: 'harbor-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const files = new Set<string>(['index.html']);
      function collect(file: string) {
        if (files.has(file)) return;
        const chunk = bundle[file];
        if (!chunk || chunk.type !== 'chunk') return;
        files.add(file);
        chunk.imports.forEach(collect);
        chunk.viteMetadata?.importedCss.forEach((css) => files.add(css));
        chunk.viteMetadata?.importedAssets.forEach((asset) => files.add(asset));
      }
      for (const item of Object.values(bundle)) {
        if (
          item.type === 'chunk' &&
          (item.isEntry || item.facadeModuleId?.endsWith('/HarborStack.tsx'))
        )
          collect(item.fileName);
      }
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') this.error('Missing offline entry document');
      const paths = [...files].map((file) => '/' + file).sort();
      paths.push(...Object.values(harborAssets));
      const version = createHash('sha256');
      for (const asset of Object.values(harborAssets))
        version.update(readFileSync(new URL('./public' + asset, import.meta.url)));
      const hash = version.update(paths.join('|')).update(html.source).digest('hex').slice(0, 16);
      this.emitFile({
        type: 'asset',
        fileName: 'harbor-stack-sw.js',
        source: `
const version = 'one-harbor-${hash}';
const files = ${JSON.stringify(paths)};
self.addEventListener('install', event => event.waitUntil(
  caches.open(version).then(cache => cache.addAll(files)).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('one-harbor-') && key !== version).map(key => caches.delete(key)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const file = url.pathname;
  if (event.request.mode === 'navigate' && /^\\/harbor-stack\\/?$/.test(file)) {
    event.respondWith(
      fetch(event.request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(version).then(cache => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.open(version).then(cache => cache.match('/index.html')))
    );
    return;
  }
  if (!files.includes(file)) return;
  event.respondWith(caches.open(version).then(cache => cache.match(file)).then(hit => hit || fetch(event.request)));
});
`,
      });
    },
  };
}
