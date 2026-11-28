const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function enter(element, distance = 12) {
  if (reduced.matches || !element.animate || element.contains(document.activeElement)) return;
  element.animate([{ opacity: 0.82, transform: `translateY(${distance}px)` }, { opacity: 1, transform: 'translateY(0)' }], { duration: 330, easing: 'cubic-bezier(.18,.7,.26,1)' });
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { observer.unobserve(entry.target); enter(entry.target); }
  });
  for (const region of document.querySelectorAll('.hero-copy,.task-head,.sheet,.tool-drawer,.section,.closing-inner,.directory')) observer.observe(region);
}
for (const region of document.querySelectorAll('#record,#tx,#perspective')) {
  new MutationObserver(() => { if (!region.hidden) enter(region, 4); }).observe(region, { childList: true });
}
const current = document.querySelector('.destinations [aria-current=page]');
if (current) current.href = location.href;
const skip = document.querySelector('.skip');
if (skip && new URLSearchParams(location.hash.slice(1)).has('request')) skip.onclick = event => {
  event.preventDefault(); document.getElementById('main').focus(); document.getElementById('main').scrollIntoView();
};
