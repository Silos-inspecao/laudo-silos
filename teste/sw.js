/* Service worker do Levantamento de Silos: deixa o app abrir sem internet.
   Página: tenta a rede primeiro (para pegar a versão nova) e usa a cópia guardada se estiver sem internet.
   Banco (Supabase) e fotos online não passam por aqui. */
const CACHE = 'silos-teste-1797430257';
const BASE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  const pre = CACHE.replace(/-\d+$/, '-');
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(pre) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), base = new URL(self.registration.scope).pathname;
  if (u.origin !== location.origin || !u.pathname.startsWith(base)) return;
  const resto = u.pathname.slice(base.length);
  if (resto.includes('/')) return; // subpastas (ex.: /teste/) têm o próprio app
  if (resto === '' || resto === 'index.html') {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); } return res; })
      .catch(() => caches.match('./index.html').then(x => x || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(r).then(x => x || fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; })));
});
