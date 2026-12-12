// LabSync LMS Service Worker — Offline Shell + Rich Interactive Web Push Delivery
const CACHE_NAME = 'labsync-lms-v2';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'LabSync LMS Alert',
    body: 'You have a new laboratory notification.',
    url: '/dashboard',
    tag: 'labsync-alert',
    requiresAck: false,
    notificationId: null,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch {
      data.body = event.data.text();
    }
  }

  const requiresAck = Boolean(data.requiresAck);
  const options = {
    body: data.body,
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/icon-192.png',
    tag: data.tag || 'labsync-alert',
    renotify: true,
    requireInteraction: requiresAck,
    vibrate: requiresAck ? [250, 120, 250, 120, 300] : [200, 100, 200],
    data: {
      url: data.url || '/dashboard',
      notificationId: data.notificationId || null,
      requiresAck,
      category: data.category || 'general',
    },
  };

  if (requiresAck && data.notificationId) {
    options.actions = [
      { action: 'ack', title: '✓ Acknowledge' },
      { action: 'review', title: 'View Change' },
    ];
  }

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification.data || {};
  const targetUrl = notifData.url || '/dashboard';
  const notificationId = notifData.notificationId || null;

  if (event.action === 'ack' && notificationId) {
    event.waitUntil(
      fetch('/api/notifications/ack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: notificationId }),
      })
        .catch(() => {})
        .then(() =>
          self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
              client.postMessage({ type: 'NOTIFICATION_ACKED', id: notificationId });
            }
          })
        )
    );
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client && targetUrl) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});