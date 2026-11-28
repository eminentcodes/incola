const picker = document.querySelector('.workspace-picker');
const toggle = picker.querySelector('summary');
const shortcuts = [...document.querySelectorAll('.task-links a')].map(link => ({ link, id: link.hash.slice(1) }));

function selectSection() {
  const fragment = location.hash.slice(1);
  const params = new URLSearchParams(fragment);
  const hasRequest = params.has('request');
  const selected = hasRequest ? params.get('section') : fragment;
  for (const { link, id } of shortcuts) {
    if (hasRequest) params.set('section', id);
    const href = `#${hasRequest ? params : id}`;
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
    if (id === selected) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  if (hasRequest && shortcuts.some(({ id }) => id === selected)) {
    const heading = document.getElementById(selected);
    heading.focus({ preventScroll: true }); heading.scrollIntoView();
  }
}

selectSection();
window.addEventListener('hashchange', selectSection);
for (const { link } of shortcuts) link.addEventListener('click', event => {
  if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && link.hash === location.hash) selectSection();
});
document.addEventListener('click', event => { if (!picker.contains(event.target)) picker.open = false; });
document.addEventListener('focusin', event => { if (!picker.contains(event.target)) picker.open = false; });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && picker.open) { picker.open = false; toggle.focus(); }
});
