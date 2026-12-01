importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyClE0paeWzhnXOJJnMEUXipB8XaLKWE-uo',
  authDomain: 'gen-lang-client-0795371293.firebaseapp.com',
  projectId: 'gen-lang-client-0795371293',
  storageBucket: 'gen-lang-client-0795371293.firebasestorage.app',
  messagingSenderId: '299205849595',
  appId: '1:299205849595:web:42ee8c3a9e55687b459b5e',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) =>
  self.registration.showNotification(payload.data?.title || 'Purohitbaaje', {
    body: payload.data?.message || 'You have a new notification.',
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: `gharmapuja-${payload.data?.notificationId || Date.now()}`,
    data: { url: payload.data?.url || '/' },
  })
);

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || '/', self.location.origin);
  if (targetUrl.origin !== self.location.origin) {
    targetUrl.href = `${self.location.origin}/`;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      const appClient = clients.find(
        (client) => new URL(client.url).origin === self.location.origin
      );
      if (appClient) {
        await appClient.focus();
        if (appClient.url !== targetUrl.href && 'navigate' in appClient) {
          await appClient.navigate(targetUrl.href);
        }
        return;
      }
      await self.clients.openWindow(targetUrl.href);
    })
  );
});
