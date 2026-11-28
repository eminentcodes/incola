import { api, ScreenError } from '/plain-request.js';
const get = name => document.getElementById(name);
const challenge = new URLSearchParams(location.hash.slice(1)).get('request');
let issuerMode, wallet, staged, details, generation = 0;
function show(value) { get('send-details').hidden = false; get('tx').textContent = JSON.stringify(value, null, 2); }
function lockOperation(locked) { const operation = get('operation'); if (operation) operation.disabled = locked; }
function returnToDesk(params) {
  const link = get('return'); link.hash = new URLSearchParams(params).toString();
  document.querySelector('[data-workspace-link="desk"]').href = link.href;
}
get('decline').onclick = () => { generation++; staged = null; get('send-details').hidden = true; get('submit').hidden = true; get('decline').hidden = true; get('prepare').disabled = false; lockOperation(false); get('progress').textContent = 'Canceled. Nothing was sent to Midnight.'; };
get('prepare').onclick = async () => {
  const run = ++generation; get('prepare').disabled = true; get('decline').hidden = false; lockOperation(true);
  try {
    const provider = Object.values(window.midnight ?? {}).find(item => item?.rdns === 'io.lace.wallet' && item.apiVersion?.startsWith('4.') && typeof item.connect === 'function');
    if (!provider) throw new ScreenError('Open this page in a browser with the Midnight Lace wallet installed and turned on.');
    wallet = await provider.connect('preview'); if ((await wallet.getConfiguration()).networkId !== 'preview') throw new ScreenError('In Lace, choose the Midnight Preview network. Then try again.');
    const { shieldedCoinPublicKey } = await wallet.getShieldedAddresses(); if (run !== generation) return;
    const operation = issuerMode ? get('operation').value : 'proveResidency';
    get('progress').textContent = 'Keep this page open while your device gets everything ready. Nothing has been sent.';
    const prepared = await api('/api/prepare', { operation, coin: shieldedCoinPublicKey, challenge }); if (run !== generation) return;
    get('progress').textContent = 'Check the details in Lace. Signing there does not send anything yet.';
    const balanced = await wallet.balanceUnsealedTransaction(prepared.tx); if (run !== generation) return;
    const inspected = await api('/api/inspect', { ticket: prepared.ticket, tx: balanced.tx }); if (run !== generation) return;
    staged = { tx: balanced.tx, hash: inspected.hash, address: prepared.address, operation, expires: prepared.expires };
    show({ network: 'preview', operation, contract: prepared.address, root: prepared.publicRoot, transactionHash: inspected.hash });
    get('submit').hidden = false; get('progress').textContent = 'You signed in Lace. Nothing has been sent. Choose Send to Midnight to continue, or Cancel to stop.';
  } catch (error) { if (run === generation) { get('progress').textContent = error instanceof ScreenError ? error.message : "Your wallet didn't finish this step. Nothing was sent. Check Lace before trying again."; get('prepare').disabled = false; get('decline').hidden = true; lockOperation(false); } }
};
get('submit').onclick = async () => {
  const item = staged; if (!item) return; staged = null; get('submit').hidden = true; get('decline').disabled = true;
  try {
    if (Date.now() >= item.expires) throw new ScreenError('This request ran out of time before it was sent. Start again.');
    if ((await wallet.getConfiguration()).networkId !== 'preview') throw new ScreenError('Nothing was sent. Switch Lace back to Midnight Preview and start again.');
    if (!issuerMode) returnToDesk({ request: challenge, tx: item.hash });
    await wallet.submitTransaction(item.tx);
    get('progress').textContent = issuerMode ? 'Sent. Wait for Midnight to confirm the change before anyone relies on the new list.' : 'Sent. Use the link below so the service can check your proof. Sending it is not a receipt.';
    if (!issuerMode) get('return').textContent = 'Check my receipt';
  } catch (error) { get('progress').textContent = error instanceof ScreenError ? error.message : "We couldn't tell whether Midnight received it. Check the confirmation code before sending anything again."; }
};
try {
  const status = await api('/api/status'); issuerMode = status.issuerMode;
  for (const blocker of status.blockers) { const item = document.createElement('li'); item.textContent = blocker; get('setup').append(item); }
  get('setup-drawer').hidden = !status.blockers.length;
  get('not-ready').hidden = !status.blockers.length;
  if (issuerMode) {
    await (await import('/enrollment.js')).openIssuerDesk(api);
  }
  else if (challenge) {
    get('claim').textContent = 'Checking this invitation with the service desk.';
    try { details = await api('/api/invitation', { challenge }); }
    catch (error) { get('claim').textContent = error.message; throw new ScreenError('Nothing has been sent. Ask the service for a new link if this one no longer works.'); }
    get('claim').textContent = `The service (${details.request.policy}) wants to know if you live in ${details.scope}. It won't receive your street address. This link expires at ${new Date(details.request.expires).toLocaleTimeString()}.`;
    const fields = [['Network', details.request.network], ['Expires', new Date(details.request.expires).toLocaleString()], ['Contract', details.request.address], ['Issuer key', details.request.issuer]];
    for (const [label, value] of fields) {
      const row = document.createElement('div'); const term = document.createElement('dt'); const description = document.createElement('dd');
      term.textContent = label; description.textContent = value; row.append(term, description); get('details').append(row);
    }
    get('invitation-details').hidden = false;
    returnToDesk({ request: challenge });
  }
  get('prepare').disabled = status.blockers.length > 0 || (!issuerMode && !details);
} catch (error) { get('progress').textContent = error.message; }
