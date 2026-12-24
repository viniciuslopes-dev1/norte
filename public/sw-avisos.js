// Tocar num aviso abre (ou traz para a frente) o Norte.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./' + (e.notification.data?.route ? '#' + e.notification.data.route : ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
    const c = list[0];
    if (!c) return self.clients.openWindow(url);
    await c.focus(); if (e.notification.data?.route) await c.navigate(url).catch(() => {});
  }));
});
