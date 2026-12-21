/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/13.5.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.5.0/firebase-messaging-compat.js');

(function initFirebaseSw() {
  try {
    const url = new URL(self.location.href);
    const rawConfig = url.searchParams.get('config');
    if (!rawConfig) return;

    const firebaseConfig = JSON.parse(rawConfig);
    if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.messagingSenderId || !firebaseConfig.appId) {
      return;
    }

    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }

    const messaging = firebase.messaging();

    // Only manually show notification for data-only payloads to avoid duplicates when notification payload is present
    messaging.onBackgroundMessage((payload) => {
      if (payload?.notification) {
        return;
      }

      const title = payload?.data?.title || 'Expiry Reminder';
      const body = payload?.data?.body || 'You have an item expiry update.';
      self.registration.showNotification(title, {
        body,
        icon: '/favicon.svg',
        data: payload?.data || {}
      });
    });
  } catch (err) {
    console.warn('[FCM SW] Initialization skipped:', err?.message || err);
  }
})();

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const nData = event.notification?.data || {};
  const productId = nData?.productId || nData?.FCM_MSG?.data?.productId;
  const targetUrl = productId ? `/items/${encodeURIComponent(String(productId))}` : '/notifications';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
