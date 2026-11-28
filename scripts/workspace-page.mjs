import { readFile } from 'node:fs/promises';

const home = 'http://127.0.0.1:4173/';
const roles = {
  desk: { name: 'Ask for proof', purpose: 'For service staff', href: `${home}app`, intro: "Need to know if someone lives in your area? Send them an invitation. You don't need their street address." },
  resident: { name: 'My invitation', purpose: 'For residents', href: 'http://127.0.0.1:4174/', intro: "See what the service is asking for before you share anything. You can say no." },
  issuer: { name: 'Add residents', purpose: 'For membership staff', href: 'http://127.0.0.1:4175/', intro: 'Add someone to an area only after the organization that checked their address sends you a signed approval.' },
};
const paths = {
  desk: 'M3 10h18v10H3z M5 10V5h14v5 M8 14h8',
  resident: 'M4 7V5l13-2v4 M3 7h18v13H3z M21 12h-6v4h6',
  issuer: 'M3 8l9-5 9 5H3z M5 11v6m5-6v6m5-6v6m4-6v6 M3 20h18',
  guide: 'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z M12 6v14',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5 M12 17h.01',
};
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const fragment = name => readFile(new URL(`../web/${name}.html`, import.meta.url), 'utf8');

export async function workspacePage(response, role) {
  const current = roles[role];
  const roleLinks = Object.entries(roles).map(([key, item]) => `<a href="${item.href}" ${key === role ? 'aria-current="page"' : ''} aria-label="${item.name}">${icon(key)}<span><strong>${item.name}</strong><small>${item.purpose}</small></span><b aria-hidden="true">${item.name}</b></a>`).join('');
  let content = await fragment(role === 'desk' ? 'native-desk' : 'native-wallet');
  if (role !== 'desk') {
    const issuer = role === 'issuer';
    content = content.replace('<!--operation-->', issuer ? '<label for="operation">What do you want to do?</label><select id="operation"><option value="deploy">Set up a new membership list</option><option value="publishRoot">Publish changes to the existing list</option></select>' : '')
      .replace('<!--review-title-->', issuer ? 'Make changes public' : 'What am I being asked?')
      .replace('<!--claim-->', issuer ? "When you're ready, send an update to Midnight so services can check memberships. The update doesn't list anyone's street address." : 'No invitation is open. Open the link the service sent you. If you didn\'t get one, ask the service for an invitation.');
    if (issuer) content = await fragment('native-issuer') + content;
  }
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#12362b"><title>${current.name} | Incola</title><link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg"><link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/workspace.css"><script type="module" src="/motion.js"></script><script type="module" src="/${role === 'desk' ? 'desk' : 'wallet'}.js"></script></head>
  <body><a class="skip" href="#main">Skip to ${current.name.toLowerCase()}</a><div class="frame studio">
  <header class="studio-bar"><a class="brand" href="${home}"><img src="/mark.svg" alt="">Incola</a><span class="bar-label">Proof of where you live</span><span class="network-label"><i class="moon" aria-hidden="true"></i> Midnight Preview</span></header>
  <div class="studio-layout"><aside class="rail"><div class="rail-inner"><nav aria-label="Choose a task"><p class="caption">What do you need to do?</p><div class="destinations">${roleLinks}</div></nav>
  <nav class="rail-guides" aria-label="Help"><p class="caption">Help</p><a href="${home}#privacy">${icon('guide')}Who sees what</a><a href="${home}#questions">${icon('help')}Common questions</a></nav></div></aside>
  <main id="main" tabindex="-1" class="studio-main"><header class="task-head"><div><p class="caption">${current.purpose}</p><h1>${current.name}</h1><p>${current.intro}</p></div><div class="contour" aria-hidden="true">${icon(role)}</div></header>
  <noscript><p class="notice">Turn on JavaScript to use this workspace. Nothing has been submitted.</p></noscript>${content}</main></div>
  <footer class="studio-foot"><span>Incola <span class="foot-separator">/</span> ${current.name}</span><nav aria-label="Footer"><a href="${home}">Home</a><a href="${home}#privacy">Who sees what</a></nav></footer></div></body></html>`;
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
}
