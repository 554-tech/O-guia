/* O Guia — service worker (v7.17)
   Objetivo: abrir offline e deixar o app instalável. Não guarda dados do usuário
   (eles ficam no IndexedDB do app). Para publicar uma versão nova, mude VERSAO abaixo. */
const VERSAO = 'o-guia-v7-17';
const FONTES = 'o-guia-fontes';
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSAO && k !== FONTES).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fontes do Google: usa a cópia guardada e atualiza em segundo plano
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTES).then(c => c.match(req).then(hit => {
      const rede = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || rede;
    })));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Página do app: tenta a rede primeiro (versão nova assim que existir) e cai para a cópia offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(r => { const cp = r.clone(); if (r.ok) caches.open(VERSAO).then(c => c.put('index.html', cp)); return r; })
        .catch(() => caches.match('index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Ícones e manifesto: cópia guardada primeiro
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});

// Toque na notificação do alarme: abre (ou volta para) o app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
