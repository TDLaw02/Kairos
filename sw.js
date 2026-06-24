/* ===== Modo Foco — Service Worker =====
   Faz o app abrir offline, carregar instantâneo e dá a base pra notificações.
   Sempre que mudar o app, troque o número da versão abaixo (CACHE) para forçar atualização. */
const CACHE = 'kairos-v2';

/* Arquivos do "esqueleto" do app que ficam guardados pra funcionar offline */
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

/* Instala e pré-guarda os arquivos */
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

/* Ativa e limpa versões antigas do cache */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Estratégia de busca:
   - Páginas (HTML): tenta a rede primeiro (pra pegar atualizações), cai pro cache se estiver offline.
   - Resto (ícones, etc): usa o cache primeiro (rápido), busca na rede se não tiver. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHTML) {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
  } else {
    e.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => cached))
    );
  }
});

/* ===== Notificações ===== */
/* Push (segundo plano) — só funciona na Fase 2, quando houver um serviço de push configurado. */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || '⟦ SISTEMA ⟧', {
    body: d.body || 'Você tem uma missão aguardando.',
    icon: './icon-192.png',
    badge: './icon-192.png',
    vibrate: [80, 40, 80]
  }));
});

/* Ao tocar na notificação, abre/foca o app */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) { if ('focus' in c) return c.focus(); }
      if (clients.openWindow) return clients.openWindow('./');
    })
  );
});
