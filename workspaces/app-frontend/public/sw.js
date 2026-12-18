/* Service worker StassieWine: только push-уведомления, без кэширования. */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Без respondWith: запросы идут в сеть как обычно. Слушатель нужен для PWA.
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    try {
      payload = { body: event.data ? event.data.text() : '' };
    } catch {
      payload = {};
    }
  }
  const title = payload.title || 'StassieWine';
  const options = {
    body: payload.body || '',
    icon: '/assets/icons/icon-192x192.png',
    badge: '/assets/icons/icon-192x192.png',
    data: { url: payload.url || '/' },
    tag: payload.tag || 'stassiewine',
    renotify: true,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = windowClients.find((client) => client.url.startsWith(self.location.origin));
      if (existing) {
        await existing.focus();
        if (existing.url !== targetUrl && typeof existing.navigate === 'function') {
          try {
            await existing.navigate(targetUrl);
          } catch {
            // ignore: already focused
          }
        }
        return;
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});
