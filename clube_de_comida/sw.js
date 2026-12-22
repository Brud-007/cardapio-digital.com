/* Necessário para mostrar notificações (sobretudo no Android). */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(function (l) {
    return l.length ? l[0].focus() : clients.openWindow('./');
  }));
});
