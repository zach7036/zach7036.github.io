// Shows a station's alerts as pop-ups, on a computer that turned them on (see assets/alerts.js). Each
// alert comes from the station, locked so that only this browser can read it. The station's address is
// in this worker's own scope, so a press on an alert opens the right one.
const name = self.registration.scope.split('/').at(-2).replace(/-/g, '+').replace(/_/g, '/');
const station = new TextDecoder().decode(Uint8Array.from(atob(name), (c) => c.charCodeAt(0)));

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', (event) => {
  let told = {};
  try { told = event.data?.json() ?? {}; } catch { told = { body: event.data?.text() }; }
  const url = new URL(told.path ?? '/', station);
  event.waitUntil(self.registration.showNotification(told.title ?? 'Wrennie', {
    body: told.body ?? '',
    icon: 'assets/icon-192.png',
    data: { url: url.origin === station ? url.href : station }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data.url));
});
