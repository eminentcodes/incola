import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { access } from 'node:fs/promises';
import { inspectBalanced, prepare } from '../src/native-wallet.mjs';
import { loadBuild, validateRequest } from '../src/native-chain.mjs';
import { auditRegistry, changeRegistry, createIssuer, local, readJSON, readPin, save } from '../src/native-files.mjs';
import { acceptEnrollment, openEnrollment, sourceIdentity } from '../src/enrollment.mjs';
import { exact } from './native-app.mjs';
import { asset, body, fault, json, listen, requireOrigin } from './web-http.mjs';
import { workspacePage } from './workspace-page.mjs';

const desk = 'http://127.0.0.1:4173';
async function invitation(id) {
  if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id)) throw fault(400, 'Invalid invitation.');
  const response = await fetch(`${desk}/api/requests/${id}`, { redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw fault(404, 'Invitation not found at the service desk.');
  const data = await response.json(); const pin = await readPin(); validateRequest(data.request, pin);
  if (data.request.challenge !== id || data.evidence || data.expired) throw fault(409, 'Invitation expired or already used.');
  return { request: data.request, scope: pin.policies.find(item => item.id === data.request.policy).scope };
}
export async function startWallet(port = 4174, issuerMode = false) {
  const tickets = new Map(); let working = false;
  return listen(port, () => '', async ({ request, response, path, origin }) => {
    if (request.method === 'GET' && path === '/') return workspacePage(response, issuerMode ? 'issuer' : 'resident');
    if (request.method === 'GET' && path === '/wallet.js') return asset(response, 'native-wallet.js', 'text/javascript');
    if (issuerMode && request.method === 'GET' && path === '/enrollment.js') return asset(response, 'native-enrollment.js', 'text/javascript');
    if (request.method === 'GET' && path === '/api/status') {
      const blockers = []; try { await loadBuild(); } catch (error) { blockers.push(error.message); }
      try { await access(local(issuerMode ? 'issuer.json' : 'holder.json')); } catch { blockers.push(issuerMode ? 'Initialize the issuer registry first.' : 'No holder key. Run npm run registry -- holder.'); }
      if (!issuerMode) { try { await readPin(); await access(process.env.SAFEADDRESS_CREDENTIAL || local('credential.json')); } catch { blockers.push('A trusted deployment and issuer-delivered credential are required.'); } }
      return json(response, { issuerMode, blockers });
    }
    if (request.method !== 'POST') throw fault(404, 'Not found.'); requireOrigin(request, origin);
    if (path.startsWith('/api/enrollment/')) {
      if (!issuerMode) throw fault(403, 'Only the local issuer agent can manage enrollments.');
      const { value } = await body(request);
      try {
        if (path === '/api/enrollment/setup') {
          exact(value, ['sourcePublicKey', 'fingerprint', 'policy', 'scope']);
          if (sourceIdentity(value.sourcePublicKey).fingerprint !== value.fingerprint) throw fault(422, 'Public key does not match the independently supplied source fingerprint.');
          const issuer = createIssuer([{ id: value.policy, scope: value.scope }], value.sourcePublicKey);
          await save(local('issuer.json'), issuer); return json(response, auditRegistry(issuer), 201);
        }
        if (path === '/api/enrollment/audit') { exact(value, []); return json(response, auditRegistry(await readJSON(local('issuer.json')))); }
        if (path === '/api/enrollment/open') {
          exact(value, ['holder', 'scope']); return json(response, await changeRegistry(issuer => openEnrollment(issuer, value.holder, value.scope)), 201);
        }
        if (path === '/api/enrollment/redeem') {
          exact(value, ['approval']); const staged = await changeRegistry(issuer => { acceptEnrollment(issuer, value.approval); return auditRegistry(issuer); });
          return json(response, staged);
        }
        throw fault(404, 'Not found.');
      } catch (error) {
        if (error.status) throw error;
        if (error.code === 'ENOENT') throw fault(503, 'Initialize the issuer with a trusted record-source public key first.');
        if (error.code === 'EEXIST') throw fault(409, path.endsWith('/setup') ? 'Issuer already exists; refusing to replace its key.' : 'Registry is busy. Try again.');
        if (error.code || error instanceof TypeError || error instanceof SyntaxError) throw fault(422, 'Invalid enrollment or issuer profile.');
        throw fault(422, error.message);
      }
    }
    for (const [id, item] of tickets) if (item.expires <= Date.now()) tickets.delete(id);
    if (path === '/api/invitation') { const { value } = await body(request); exact(value, ['challenge']); return json(response, await invitation(value.challenge)); }
    if (path === '/api/prepare') {
      const { value } = await body(request); exact(value, ['operation', 'coin', 'challenge']);
      if (!(issuerMode ? ['deploy', 'publishRoot'] : ['proveResidency']).includes(value.operation)) throw fault(403, 'Operation not available in this role.');
      if (working || tickets.size >= 12) throw fault(429, 'The local prover is busy or there are too many unsigned transactions.');
      working = true;
      try {
        const claim = issuerMode ? undefined : (await invitation(value.challenge)).request;
        const { tx, expected, expires, publicRoot } = await prepare(value.operation, value.coin, claim);
        const ticket = randomUUID(); tickets.set(ticket, { expected, expires }); return json(response, { ticket, tx, address: expected.address, expires, publicRoot });
      } catch (error) { throw fault(422, error.code === 'ENOENT' ? 'Missing a private local file or a compiled proving artifact.' : error.name === 'TypeError' && error.message === 'fetch failed' ? 'Local prover or desk unavailable.' : 'Transaction could not be prepared. Check the pinned deployment, active membership, local proving server and circuit artifacts.'); }
      finally { working = false; }
    }
    if (path === '/api/inspect') {
      const { value } = await body(request, 12 * 1024 * 1024); exact(value, ['ticket', 'tx']); const prepared = tickets.get(value.ticket);
      if (!prepared) throw fault(409, 'Transaction preparation is unknown or expired.');
      const result = inspectBalanced(value.tx, prepared.expected); tickets.delete(value.ticket); return json(response, result);
    }
    throw fault(404, 'Not found.');
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const issuer = process.argv[2] === '--issuer'; const port = issuer && process.argv[3] === '--standalone' ? 4175 : 4174;
  const agent = await startWallet(port, issuer); console.log(`Midnight ${issuer ? 'issuer' : 'resident'} wallet: ${agent.origin}`);
}
