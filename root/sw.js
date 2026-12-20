// Früher lag hier BackUp (jetzt unter /backup/). Dieser Service Worker meldet die alte
// Installation ab und löscht nur ihre Caches – LOCKED unter /trainingsApp/locked/ bleibt unberührt.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const scope = self.registration.scope;
    for (const k of await caches.keys()) if (k.endsWith(scope)) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});
