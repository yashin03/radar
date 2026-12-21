// Push-уведомления и офлайн-режим (с 21.12.2026).
// Оболочка приложения (index.html, иконки, manifest) берётся из сети, а при её отсутствии из кэша: приложение открывается в метро.
// Данные (data.enc.json) кэширует сама страница в localStorage и показывает, от какого они времени. Запросы к GitHub API не трогаем.
const CACHE = 'shell-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/data.enc.json') || u.pathname.endsWith('/sw.js')) return;
  const nav = r.mode === 'navigate';
  const key = nav ? new URL('index.html', self.registration.scope).href : u.origin + u.pathname;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
      const res = await fetch(r, { cache: 'no-store', signal: ctl.signal }); clearTimeout(t);
      if (res.ok) c.put(key, res.clone()).catch(() => {});
      return nav && res.redirected ? new Response(res.body, { status: res.status, headers: res.headers }) : res;
    } catch (x) {
      const hit = await c.match(key) || (nav && await c.match(new URL('./', self.registration.scope).href));
      if (hit) return hit;
      throw x;
    }
  })());
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  const scope = self.registration.scope;
  e.waitUntil(self.registration.showNotification(d.title || 'Обновление', {
    body: d.body || 'Данные обновлены', tag: d.tag || 'upd', renotify: true,
    icon: scope + 'icon-192.png', badge: scope + 'icon-192.png', data: { url: d.url || scope }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
