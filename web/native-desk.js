import { api } from '/plain-request.js';
const get = name => document.getElementById(name);
const params = new URLSearchParams(location.hash.slice(1));
let request, checking = false;
function renderRequest(item) {
  request = item; get('invitation').hidden = false; get('lookup').hidden = false;
  get('summary').textContent = `Service: ${item.policy}. Use this link before ${new Date(item.expires).toLocaleTimeString()}.`;
  get('pass').href = `http://127.0.0.1:4174/#${new URLSearchParams({ request: item.challenge })}`;
  get('share-link').value = get('pass').href;
}
get('network').onclick = async () => {
  get('network').disabled = true; get('head').hidden = false; get('head').textContent = 'Reading Midnight Preview...';
  try { const block = await api('/api/network'); get('head').textContent = `Connected to Midnight Preview. Latest block: ${block.height}. This is not a residency receipt.`; }
  catch (error) { get('head').textContent = error.message; } finally { get('network').disabled = false; }
};
function renderEvidence(evidence) {
  get('receipt-empty').hidden = true;
  document.querySelector('[data-workspace-link="resident"]').hash = '';
  get('receipt-block').textContent = `Recorded in block ${evidence.blockHeight}.`;
  get('receipt-hash').value = evidence.transactionHash; get('chain-receipt').hidden = false;
  get('state').textContent = 'Confirmed. The resident met the area requirement for this invitation when the service checked it.';
  const text = JSON.stringify({ request, evidence }, null, 2); get('record').textContent = text; get('receipt-details').hidden = false;
  get('export').href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); get('export').download = `midnight-${evidence.transactionHash}.json`;
  get('export').hidden = false; get('lookup').hidden = true; get('invitation').hidden = true;
}
get('open').onclick = async () => {
  get('open').disabled = true;
  try { const item = await api('/api/requests', { policy: get('policy').value }); location.hash = new URLSearchParams({ request: item.challenge }); location.reload(); }
  catch (error) { get('status').textContent = error.message; get('open').disabled = false; }
};
get('verify').onclick = async () => {
  if (checking || !request) return; checking = true; get('verify').disabled = true;
  try {
    const transactionHash = get('hash').value.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(transactionHash)) throw new Error('Copy the whole confirmation code. It has 64 letters and numbers.');
    get('state').textContent = 'Checking whether this proof matches your invitation.';
    while (Date.now() < request.expires) {
      const result = await api(`/api/requests/${request.challenge}/confirm`, { transactionHash });
      if (result.status === 'verified') { renderEvidence(result.evidence); return; }
      get('state').textContent = 'Midnight has not confirmed this yet. Leave this page open while we check again.';
      await new Promise(resolve => setTimeout(resolve, 6000));
    }
    throw new Error('The invitation ran out of time. Make a new link to try again.');
  } catch (error) { get('state').textContent = error.message; } finally { checking = false; get('verify').disabled = false; }
};
try {
  const status = await api('/api/status'); get('status').textContent = status.ready ? 'Ready. Choose the service and area to make a link.' : "You can't make invitations yet. Ask the person who runs this service to finish setup.";
  get('chain-state').textContent = status.ready ? `Contract verified at Preview block ${status.height}. This isn't a resident's receipt.` : 'No contract verified by this desk. It cannot accept residency proofs yet.';
  if (status.ready) { get('chain-address').textContent = `Contract address: ${status.address}`; get('chain-address').hidden = false; }
  if (!status.ready) {
    for (const blocker of status.blockers) { const item = document.createElement('li'); item.textContent = blocker; get('desk-blockers').append(item); }
    get('desk-setup').hidden = false;
  }
  get('desk-state').textContent = status.ready ? 'Ready' : 'Setup required';
  if (status.ready) { get('policy').replaceChildren(); for (const item of status.policies) get('policy').add(new Option(`${item.id} / ${item.scope}`, item.id)); get('policy').disabled = false; get('open').disabled = false; }
  const id = params.get('request'); if (id && /^[a-f0-9]{64}$/.test(id)) {
    const data = await api(`/api/requests/${id}`); renderRequest(data.request);
    if (data.evidence) renderEvidence(data.evidence);
    else if (data.expired) { get('state').textContent = 'Expired. Create a new request.'; get('invitation').hidden = true; get('lookup').hidden = true; }
    else {
      document.querySelector('[data-workspace-link="resident"]').href = get('pass').href;
      if (params.get('tx')) { get('hash').value = params.get('tx'); get('verify').click(); }
    }
  }
} catch (error) {
  if (get('desk-state').textContent === 'Checking setup') {
    get('chain-state').textContent = 'Could not check Midnight. No deployment has been verified by this page.';
    get('desk-state').textContent = 'Not ready'; get('status').textContent = error.message;
  } else get('state').textContent = error.message;
}
