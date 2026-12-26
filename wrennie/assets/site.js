// Copy a command. (Without this file everything still reads, and can be copied by hand.)
document.querySelectorAll('.cmd').forEach((box) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Copy';
  button.setAttribute('aria-live', 'polite');
  button.addEventListener('click', async () => {
    const text = box.querySelector('code').textContent.trim();
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren(box.querySelector('code'));
      button.textContent = 'Selected';
    }
    setTimeout(() => (button.textContent = 'Copy'), 2000);
  });
  box.append(button);
});

// A link to one answer opens it.
const openLinked = () => {
  const linked = document.getElementById(location.hash.slice(1));
  if (linked?.tagName !== 'DETAILS') return;
  linked.open = true;
  linked.scrollIntoView();
};
addEventListener('hashchange', openLinked);
openLinked();
