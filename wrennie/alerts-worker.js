// Shows a station's alerts, on a computer or phone that turned them on (see assets/alerts.js and
// assets/phone.js). Each alert comes from the station, locked so that only this browser can read it. The
// station's address is in this worker's own scope, so a press on an alert opens the right one. A scope
// that ends in app/ is an icon on an iPhone's Home Screen: a press can only open its own page, which
// goes on to the station.
const [, name, app] = self.registration.scope.match(/\/stations\/([^/]+)\/(app\/)?$/);
const station = new TextDecoder().decode(Uint8Array.from(atob(name.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
const page = new URL('phone.html', self.location.href).href;
const pages = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
const leave = async (what, text) => (await caches.open('wrennie-alerts')).put(`${self.registration.scope}${what}`, new Response(text));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let told = {};
  try { told = event.data.json(); } catch { /* shown as it can be */ }
  // (A station with a web address of its own, for away from home, says the whole address.)
  let url = new URL(told.url ?? told.path ?? '/', station);
  if (!/^https?:$/.test(url.protocol)) url = new URL(station);
  event.waitUntil(Promise.all([
    self.registration.showNotification(told.title ?? 'Wrennie', { body: told.body ?? '', icon: 'assets/icon-192.png', data: { url: url.href } }),
    // The phone's page says so when the first one is here, also when it was closed meanwhile.
    leave('arrived', 'yes').catch(() => {}),
    pages().then((all) => all.forEach((p) => p.postMessage({ wrennie: 'arrived' })))
  ]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { url } = event.notification.data;
  event.waitUntil((async () => {
    if (!app) return self.clients.openWindow(url);
    await leave('pressed', url);
    const open = (await pages()).find((p) => p.url.startsWith(page));
    if (!open) return self.clients.openWindow(page);
    open.postMessage({ wrennie: 'pressed' });
    return open.focus();
  })());
});
