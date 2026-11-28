import { readFile } from 'node:fs/promises';

const home = 'http://127.0.0.1:4173/';
const roles = {
  desk: { name: 'Ask for proof', purpose: 'For service staff', intro: "Need to know if someone lives in your area? Send them an invitation. You don't need their street address." },
  resident: { name: 'My invitation', purpose: 'For residents', intro: "See what the service is asking for before you share anything. You can say no." },
  issuer: { name: 'Add residents', purpose: 'For membership staff', intro: 'Add someone to an area only after the organization that checked their address sends you a signed approval.' },
};
const fragment = name => readFile(new URL(`../web/${name}.html`, import.meta.url), 'utf8');
const navigation = {
  desk: { label: 'Service desk', href: `${home}app`, sections: [['invite-title', 'Invitation'], ['receipt-title', 'Receipt'], ['chain-title', 'Network status']] },
  resident: { label: 'Resident', href: 'http://127.0.0.1:4174/', sections: [['review-title', 'My invitation'], ['send-title', 'Send status']] },
  issuer: { label: 'Membership staff', href: 'http://127.0.0.1:4175/', sections: [['enroll-title', 'Residents'], ['review-title', 'List updates'], ['send-title', 'Send status']] },
};

function workspaceHeader(role) {
  const shortcuts = navigation[role].sections.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('');
  const destinations = Object.entries(navigation).map(([key, item]) => key === role
    ? `<span aria-current="page">${item.label}<small>Current</small></span>`
    : `<a href="${item.href}" data-workspace-link="${key}">${item.label}</a>`).join('');
  return `<header class="workspace-header"><div class="workspace-bar wrap"><a class="brand" href="${home}" aria-label="Incola home"><img src="/mark.svg" alt="">Incola</a>
  <nav class="task-links" aria-label="${navigation[role].label} sections">${shortcuts}</nav>
  <details class="workspace-picker" data-workspace="${role}"><summary>Switch workspace</summary><nav aria-label="Workspaces">${destinations}</nav></details></div></header>`;
}

export async function workspacePage(response, role) {
  const current = roles[role];
  let content = await fragment(role === 'desk' ? 'native-desk' : 'native-wallet');
  if (role !== 'desk') {
    const issuer = role === 'issuer';
    content = content.replace('<!--operation-->', issuer ? '<label for="operation">What do you want to do?</label><select id="operation"><option value="deploy">Set up a new membership list</option><option value="publishRoot">Publish changes to the existing list</option></select>' : '')
      .replace('<!--review-title-->', issuer ? 'Make changes public' : 'What am I being asked?')
      .replace('<!--claim-->', issuer ? "When you're ready, send an update to Midnight so services can check memberships. The update doesn't list anyone's street address." : 'No invitation is open. Open the link the service sent you. If you didn\'t get one, ask the service for an invitation.');
    if (issuer) content = await fragment('native-issuer') + content;
  }
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#12362b"><title>${current.name} | Incola</title><link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg"><link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/workspace.css"><script type="module" src="/workspace-nav.js"></script><script type="module" src="/motion.js"></script><script type="module" src="/${role === 'desk' ? 'desk' : 'wallet'}.js"></script></head>
  <body><a class="skip" href="#main">Skip to ${current.name.toLowerCase()}</a><div class="frame studio">
  ${workspaceHeader(role)}
  <div class="workbook wrap">
  <main id="main" tabindex="-1" class="studio-main"><header class="task-head"><div><p class="caption">${current.purpose}</p><h1>${current.name}</h1><p>${current.intro}</p></div><aside class="privacy-margin"><span class="caption">Midnight's part</span><p>${role === 'issuer' ? 'Your organization checks the address. Midnight records a change to the membership list, not the original document.' : role === 'resident' ? 'Your device makes a proof from your membership. The public record does not contain your bill or street address.' : 'Midnight checks whether the resident belongs to the approved area. Your service checks the receipt against its invitation.'}</p></aside></header>
  <noscript><p class="notice">Turn on JavaScript to use this workspace. Nothing has been submitted.</p></noscript>${content}</main></div>
  </div></body></html>`;
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
}
