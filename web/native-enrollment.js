export async function openIssuerDesk(api) {
  const get = name => document.getElementById(name); const notice = text => { get('enrollment-status').textContent = text; };
  const render = audit => { get('registry-audit').textContent = JSON.stringify(audit, null, 2); };
  get('enrollment').hidden = false; let download;
  try {
    const audit = await api('/api/enrollment/audit', {}); render(audit);
    for (const scope of audit.scopes) get('enroll-scope').add(new Option(scope, scope));
    get('enrollment-tools').hidden = false; notice(`Memberships marked active on this device: ${audit.activeCredentials}. Changes only count for services after Midnight confirms them.`);
  } catch (error) {
    if (error.status !== 503) { notice(error.message); return; }
    notice('Before adding anyone, choose whose signed approvals you trust.');
    get('source-setup').hidden = false; get('pin-source').onclick = async () => {
      const button = get('pin-source'); button.disabled = true;
      try {
        const file = get('source-pem').files[0]; if (!file || file.size > 1024) throw new Error('Choose the public key file (.pem) from the organization, no larger than 1 KB.');
        const sourcePublicKey = await file.text(); if (!sourcePublicKey.trim().startsWith('-----BEGIN PUBLIC KEY-----') || sourcePublicKey.includes('PRIVATE KEY')) throw new Error('Choose a public key file. Never share a private key.');
        await api('/api/enrollment/setup', { sourcePublicKey, fingerprint: get('source-fingerprint').value.trim(), policy: get('source-policy').value.trim(), scope: get('source-scope').value.trim() });
        location.reload();
      } catch (reason) { notice(reason.message); button.disabled = false; }
    }; return;
  }
  get('open-enrollment').onclick = async () => {
    const button = get('open-enrollment'); button.disabled = true; get('download-enrollment').hidden = true;
    try {
      const holder = get('holder-commitment').value.trim(); if (!/^[a-f0-9]{64}$/.test(holder)) throw new Error('Enter the 64-character public membership code from the resident.');
      const request = await api('/api/enrollment/open', { holder, scope: get('enroll-scope').value });
      if (download) URL.revokeObjectURL(download); download = URL.createObjectURL(new Blob([JSON.stringify(request, null, 2)], { type: 'application/json' }));
      const link = get('download-enrollment'); link.href = download; link.download = 'residency-request.json'; link.hidden = false;
      notice(`Send the downloaded request privately to the organization before ${new Date(request.expiresAt).toLocaleTimeString()}. The resident is not on the list yet.`);
    } catch (error) { notice(error.message); } finally { button.disabled = false; }
  };
  get('redeem-enrollment').onclick = async () => {
    const button = get('redeem-enrollment'); button.disabled = true;
    try {
      const file = get('signed-approval').files[0]; if (!file || file.size > 3500) throw new Error('Choose the signed approval file (.json), not an ID or address document.');
      const approval = JSON.parse(await file.text()); const audit = await api('/api/enrollment/redeem', { approval }); render(audit);
      get('signed-approval').value = ''; get('download-enrollment').hidden = true;
      notice('The signature matches. The membership is saved on this device. Publish the change and wait for Midnight to confirm it.');
    } catch (error) { notice(error instanceof SyntaxError ? 'This file could not be read. Ask the organization for its signed .json file.' : error.message); } finally { button.disabled = false; }
  };
}
