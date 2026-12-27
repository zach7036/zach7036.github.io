// Pop-ups on a computer, for a station at a plain http address at home. Browsers only allow them
// from a secure (https) page, so Wrennie opens this one in a small window. It asks the browser, and
// hands what the browser answers straight back to the station's page that opened it. Nothing is sent
// to this website, and the alerts never go through it.
const asked = new URLSearchParams(location.hash.slice(1));
const key = asked.get('key') ?? '';
const station = homeStation(asked.get('station') ?? '');
const button = document.getElementById('turn-on');
const told = document.getElementById('told');
const say = (text) => { if (told.textContent !== text) told.textContent = text; told.hidden = false; };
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

const edge = /\bEdg\//.test(navigator.userAgent);
const show = (id, on = true) => { document.getElementById(id).hidden = !on; };
const pause = (ms) => new Promise((later) => setTimeout(later, ms));
const AGAIN = 'wrennie.again';

/** Points at the sign in Edge's address bar that has the question behind it ('bell' or 'blocked'), or says the bell has 'gone'. Null: nothing to point at. */
function point(what) {
  // (In the small window the station's page opens, the sign is in the top left corner, right above this page's own.)
  const small = outerWidth < 640;
  document.body.classList.toggle('pointing', small && !!what);
  document.querySelectorAll('.up').forEach((e) => { e.textContent = small ? 'just above' : 'at the start of the address bar'; });
  ['bell', 'gone', 'blocked'].forEach((id) => show(id, id === what));
  button.hidden = !!what;
  show('next-edge', edge && !what);
}

/**
 * Asks the browser, and waits for its answer for as long as this window is open, however it is given.
 * Most browsers put a question on the screen. Edge doesn't, for a website it isn't familiar with: it
 * puts a crossed-out bell in the address bar for some 18 seconds. It shows that again only for a page that is
 * opened anew, and after about three times it blocks the site by itself. So Edge is asked once for each
 * press, this page points at the sign that is there now, and nothing is asked that nobody pressed for.
 */
async function allowed() {
  let answer = null;
  if (Notification.permission === 'default') Notification.requestPermission().then((a) => { answer = a; });
  let shown;
  const since = Date.now();
  while (Notification.permission !== 'granted') {
    const waited = Date.now() - since, blocked = Notification.permission === 'denied';
    if (edge) {
      const now = blocked ? 'blocked' : waited > 17000 ? 'gone' : waited > 400 ? 'bell' : null;
      if (now && now !== shown) point(shown = now);
    } else if (blocked) say('Your browser is blocking alerts from this page. Press the sign at the start of the address bar and allow notifications. This window does the rest.');
    else if (answer === 'default') throw new Error('Your browser needs an answer first. Press Turn on alerts again, and choose Allow.');
    else if (waited > 6000) say('No question from your browser? Press the bell at the start of the address bar, then press Allow.');
    await pause(200);
  }
  told.hidden = true;
  point(null);
}

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function turnOn() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return say('This browser can’t show alerts. Open Wrennie in Chrome, Edge, Firefox or Safari and try again there.');
  await allowed();
  ['next', 'next-edge'].forEach((id) => show(id, false));
  // Each station has a worker of its own here, whose name says which one it is.
  const registration = await navigator.serviceWorker.register('alerts-worker.js', { scope: `stations/${base64url(new TextEncoder().encode(station.origin))}/` });
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (worker.state !== 'activated') await new Promise((ready) => worker.addEventListener('statechange', () => worker.state === 'activated' && ready()));
  const before = await registration.pushManager.getSubscription();
  if (before && base64url(new Uint8Array(before.options.applicationServerKey ?? [])) !== key) await before.unsubscribe();
  const slow = setTimeout(() => show('working'), 1000);
  const subscription = await Promise.race([
    registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }),
    pause(90000).then(() => { throw new Error('Your browser couldn’t reach its own alert service. Check that this computer is online, then try again.'); })
  ]).finally(() => { clearTimeout(slow); show('working', false); });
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
  show('next', !edge);
  show('next-edge', edge);
  document.getElementById('bell-again').addEventListener('click', () => { sessionStorage.setItem(AGAIN, '1'); location.reload(); });
  const pressed = () => {
    button.disabled = true;
    told.hidden = true;
    turnOn()
      .catch((e) => say(e.name === 'AbortError' ? 'This browser wouldn’t turn them on. If it is Brave, turn on “Use Google services for push messaging” in its settings first.' : e.message))
      .finally(() => { button.disabled = false; });
  };
  button.addEventListener('click', pressed);
  if (sessionStorage.getItem(AGAIN)) { sessionStorage.removeItem(AGAIN); pressed(); }
}
