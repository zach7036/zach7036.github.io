// Alerts on a phone. Wrennie's code opens this page on the phone: phones only allow alerts from a secure
// (https) page, and a station at home has none. The page asks the phone, and then opens the station's own
// page, over the network at home, with what the phone answered. On an iPhone it has to be opened from an
// icon on the Home Screen first, which is Apple's rule.
//
// What the code says is after the # in the address, which a browser keeps to itself, and so is the answer:
// this website is never sent either. The alerts go from the station to the phone's own alert service,
// locked for this phone.
const $ = (id) => document.getElementById(id);
const pause = (ms) => new Promise((later) => setTimeout(later, ms));
const agent = navigator.userAgent;
const iphone = /iPhone|iPod/.test(agent), ipad = /iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
const apple = iphone || ipad, android = /Android/.test(agent);
const device = iphone ? 'iPhone' : ipad ? 'iPad' : android && !/Mobile/.test(agent) ? 'tablet' : 'phone';
const [, major, minor] = apple ? (agent.match(/Version\/(\d+)\.(\d+)/) ?? []) : []; // (Apple's web pages can send alerts from 16.4 on)
const icon = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const VIEWS = ['iphone', 'ask', 'working', 'finish', 'on', 'too-old', 'other-browser', 'not-a-phone', 'no-code'];
const only = (name) => VIEWS.forEach((id) => { $(id).hidden = id !== name; });
const say = (text) => { $('told').textContent = text ?? ''; $('told').hidden = !text; };
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// -- what the code said, kept for the next time the icon is pressed ----------------------------------
const KEPT = 'wrennie.phone';
function read(text) {
  // (The station's address, and where that is a name its number at home, which every phone finds.)
  const [, code, key, at, number] = text.match(/^#?([a-z0-9]{16})\.([\w-]{80,100})\.(https?:\/\/[^~]+)(?:~([\d.]+(?::\d+)?))?$/) ?? [];
  const near = number ? `http://${number}` : at;
  if (!code || !homeStation(near) || !homeStation(at)) return null;
  return { code, key, station: at, near, answer: null, on: false };
}
const kept = () => { try { return JSON.parse(localStorage.getItem(KEPT)); } catch { return null; } };
const keep = (changes) => { Object.assign(setup, changes); try { localStorage.setItem(KEPT, JSON.stringify(setup)); } catch { /* it asks again next time */ } };
const before = kept(), here = read(location.hash);
const setup = here && here.code !== before?.code ? here : before;

/** The worker that shows this station's alerts. Each station has its own, whose name says which one it is. */
const scope = () => new URL(`stations/${base64url(new TextEncoder().encode(setup.station))}/${icon && apple ? 'app/' : ''}`, location.href).href;
// What the worker leaves for this page: that an alert came, and the one that was pressed (on an iPhone it can only open this page).
const left = async (what) => (await (await caches.open('wrennie-alerts')).match(`${scope()}${what}`))?.text();
const forget = async (what) => (await caches.open('wrennie-alerts')).delete(`${scope()}${what}`);

/** Alerts are on. Where one was pressed to get here, on to the bird (the button does it too, if the phone doesn't). */
async function on() {
  only('on');
  $('open').href = setup.station;
  const pressed = await left('pressed').catch(() => null);
  if (!pressed) return;
  await forget('pressed');
  $('open').href = pressed;
  location.assign(pressed);
}

/** Alerts are on once one came, whether or not this page was open then. */
async function look() {
  if (setup.on || !setup.answer) return;
  if (await left('arrived').catch(() => null)) { keep({ on: true }); void on(); }
}

async function permission() {
  let answer = null;
  if (Notification.permission === 'default') Notification.requestPermission().then((a) => { answer = a; });
  for (let waited = 0; Notification.permission === 'default'; waited += 200) {
    if (answer === 'default') throw new Error(`Your ${device} needs an answer first. Press the button again, and choose Allow.`);
    if (waited === 6000) say('No question on the screen? Look for a bell or a message at the edge of it, and press Allow there.');
    await pause(200);
  }
  if (Notification.permission === 'granted') return say();
  throw new Error(apple
    ? `Alerts are turned off for this icon. Open Settings on your ${device}, then Notifications → Bird Alerts. Turn them on, and press the button again.`
    : 'Your browser is blocking alerts from this page. Press the sign at the start of the address bar, then Permissions, and allow notifications. Then press the button again.');
}

async function turnOn() {
  await permission();
  only('working');
  await forget('arrived').catch(() => {});
  const registration = await navigator.serviceWorker.register('alerts-worker.js', { scope: scope() });
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (worker.state !== 'activated') await new Promise((ready) => worker.addEventListener('statechange', () => worker.state === 'activated' && ready()));
  const old = await registration.pushManager.getSubscription();
  if (old && base64url(new Uint8Array(old.options.applicationServerKey ?? [])) !== setup.key) await old.unsubscribe();
  const subscription = await Promise.race([
    registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(setup.key) }),
    pause(60000).then(() => { throw new Error(`Your ${device} couldn’t reach its own alert service. Check that it is online, then try again.`); })
  ]);
  const { endpoint, keys } = subscription.toJSON();
  keep({ on: false, answer: base64url(new TextEncoder().encode(JSON.stringify({ name: apple ? device : `Android ${device}`, endpoint, ...keys }))) });
  finish();
  location.assign($('finish-it').href); // the station's page takes it from here (and this one says how, for whoever comes back to it)
}

/** The answer is here: what is left is to give it to the station, whose page does that. */
function finish() {
  const at = (origin) => `${origin}/phone#${setup.code}.${setup.answer}`;
  $('finish-it').href = at(setup.near);
  $('other').href = at(setup.station);
  $('other-way').hidden = setup.near === setup.station;
  only('finish');
}

document.querySelectorAll('.device').forEach((e) => { e.textContent = device; });
if (ipad) $('where').textContent = 'top';
// Where Safari keeps Share on an iPhone: behind three lines in 27, behind three dots in 26 (the lines came
// later), and on the screen itself before that and in most other browsers.
$(iphone && major >= 26 ? 'by-menu' : 'by-share').hidden = false;
$('dots').hidden = major >= 27;
$('keep-app').hidden = !(major >= 26);
if (!setup) only('no-code');
else if (!apple && !android) only('not-a-phone');
else if (major && major * 100 + +minor < 1604) only('too-old');
else if (apple && !icon) only('iphone');
else if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) only(apple ? 'too-old' : 'other-browser');
else {
  keep({});
  const start = () => {
    $('turn-on').disabled = true;
    turnOn()
      .catch((e) => { only('ask'); say(e.name === 'AbortError' ? 'This browser wouldn’t turn them on. Try again, or open this page in another browser.' : e.message); })
      .finally(() => { $('turn-on').disabled = false; });
  };
  $('turn-on').addEventListener('click', start);
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.wrennie === 'arrived') keep({ on: true });
    void on(); // (or one was pressed, with this page open)
  });
  navigator.serviceWorker.startMessages?.();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void look(); });
  if (setup.on) void on();
  else if (setup.answer) { finish(); void look(); }
  else only('ask');
}
