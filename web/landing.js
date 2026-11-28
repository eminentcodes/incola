const menu = document.querySelector('.mobile-menu');
menu.addEventListener('click', event => { if (event.target.closest('a')) menu.open = false; });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
const invitation = new URLSearchParams(location.hash.slice(1));
if (/^[a-f0-9]{64}$/.test(invitation.get('request') ?? '')) {
  const handoff = new URLSearchParams({ request: invitation.get('request') });
  if (/^[a-f0-9]{64}$/.test(invitation.get('tx') ?? '')) handoff.set('tx', invitation.get('tx'));
  for (const link of document.querySelectorAll('a[href="/app"]')) link.href = `/app#${handoff}`;
  for (const link of document.querySelectorAll('a[href="http://127.0.0.1:4174/"]')) link.hash = new URLSearchParams({ request: invitation.get('request') }).toString();
}

const views = {
  desk: ['What the service sees', [['Service and area', 'Visible'], ['Proof for this invitation', 'Can check'], ['Street address', 'Not shared'], ['Bill or lease', 'Not shared']]],
  issuer: ['What membership staff see', [['Area you belong to', 'Visible'], ['Your membership code', 'Visible'], ['Who signed the approval', 'Can check'], ['Your private wallet key', 'Not shared']]],
  ledger: ['What anyone can see on Midnight', [['Service and area codes', 'Public'], ['Updates to the membership list', 'Public'], ['Receipt code', 'Public'], ['Street address or document', 'Not included']]],
};
const controls = document.querySelectorAll('[data-view]');
for (const control of controls) control.addEventListener('click', () => {
  for (const item of controls) item.setAttribute('aria-pressed', String(item === control));
  const [title, rows] = views[control.dataset.view]; document.querySelector('#view-title').textContent = title;
  document.querySelector('#view-fields').replaceChildren(...rows.map(([field, visibility]) => {
    const row = document.createElement('div'); const term = document.createElement('dt'); const value = document.createElement('dd');
    term.textContent = field; value.textContent = visibility; row.append(term, value); return row;
  }));
});
function markSection() {
  for (const link of document.querySelectorAll('.topnav a,.mobile-menu nav a')) {
    if (link.hash === location.hash) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  }
}
markSection(); window.addEventListener('hashchange', markSection);
