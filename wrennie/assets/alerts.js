// Pop-ups on a computer, for a station at a plain http address at home. Browsers only allow them
// from a secure (https) page, so Wrennie opens this one in a small window. It asks the browser, and
// hands what the browser answers straight back to the station's page that opened it. Nothing is sent
// to this website, and the alerts never go through it.
const asked = new URLSearchParams(location.hash.slice(1));
const key = asked.get('key') ?? '';
const station = homeStation(asked.get('station') ?? '');
const button = document.getElementById('turn-on');
const told = document.getElementById('told');
const say = (text) => { told.textContent = text; told.hidden = false; };
const only = (name) => ['ask', 'done', 'lost'].forEach((id) => { document.getElementById(id).hidden = id !== name; });

/** The address of a station on a home network, or null for anything else: no other site gets to ask from here. */
function homeStation(text) {
  let url;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== 'http:' || url.origin !== text) return null;
  const name = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (name.includes(':')) return name === '::1' || /^f[cde]/.test(name) ? url : null;
  const parts = name.split('.');
  if (parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p))) {
    const [a, b] = parts.map(Number);
    return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) ? url : null;
  }
  return parts.length === 1 || /\.(local|localhost|lan|home|internal|localdomain|box|home\.arpa|ts\.net)$/.test(name) ? url : null;
}

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function turnOn() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return say('This browser can’t show alerts. Open Wrennie in Chrome, Edge, Firefox or Safari and try again there.');
  const answer = await Notification.requestPermission();
  if (answer === 'denied') return say('Your browser is blocking alerts from this page. Press the sign at the start of the address bar, allow notifications, then press Turn on alerts again.');
  if (answer !== 'granted') return say('Your browser needs an answer first. Press Turn on alerts again, and choose Allow.');
  // Each station has a worker of its own here, whose name says which one it is.
  const registration = await navigator.serviceWorker.register('alerts-worker.js', { scope: `stations/${base64url(new TextEncoder().encode(station.origin))}/` });
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (worker.state !== 'activated') await new Promise((ready) => worker.addEventListener('statechange', () => worker.state === 'activated' && ready()));
  const before = await registration.pushManager.getSubscription();
  if (before && base64url(new Uint8Array(before.options.applicationServerKey ?? [])) !== key) await before.unsubscribe();
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  const saved = new Promise((done, failed) => {
    addEventListener('message', (e) => {
      if (e.origin !== station.origin || e.source !== opener) return;
      if (e.data?.wrennie === 'saved') done();
      else if (e.data?.wrennie) failed(new Error('Your station couldn’t save it. Close this window and try again.'));
    });
    setTimeout(() => failed(new Error('Your station didn’t answer. Close this window and try again.')), 20000);
  });
  opener.postMessage({ wrennie: 'subscription', subscription: subscription.toJSON() }, station.origin);
  await saved;
  only('done');
  setTimeout(() => close(), 1600);
}

if (!station || !opener || !/^[A-Za-z0-9_-]{80,100}$/.test(key)) only('lost');
else {
  document.getElementById('where').textContent = station.host;
  only('ask');
  button.addEventListener('click', () => {
    button.disabled = true;
    told.hidden = true;
    turnOn()
      .catch((e) => say(e.name === 'AbortError' ? 'This browser wouldn’t turn them on. If it is Brave, turn on “Use Google services for push messaging” in its settings first.' : e.message))
      .finally(() => { button.disabled = false; });
  });
}
