// The page a phone opens from the code in Wrennie: it gets the ntfy app and adds the station's
// channel to it. The channel's name is in the part of the address after the #, which a browser keeps
// to itself: it is never sent to this website.
const topic = decodeURIComponent(location.hash.slice(1));
const agent = navigator.userAgent;
const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
const show = (name) => { document.getElementById(name).hidden = false; };

if (!/^wrennie-[a-z0-9]{10,40}$/.test(topic)) show('no-code');
else if (!apple && !/Android/.test(agent)) show('not-a-phone');
else {
  const steps = document.getElementById(apple ? 'iphone' : 'android');
  steps.hidden = false;
  show('then');
  document.querySelectorAll('.topic').forEach((box) => { box.textContent = topic; });
  if (apple) {
    const copy = document.getElementById('copy');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(topic);
        copy.textContent = 'Copied';
      } catch {
        getSelection().selectAllChildren(steps.querySelector('.topic'));
        copy.textContent = 'Press and hold it below to copy';
      }
    });
  } else document.getElementById('add').href = `ntfy://ntfy.sh/${topic}?display=Wrennie`;
}
