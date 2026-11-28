import { pathToFileURL } from 'node:url';
import { assert, head, loadBuild, openRequest, snapshot, verifyTransaction } from '../src/native-chain.mjs';
import { local, readJSON, readPin, save } from '../src/native-files.mjs';
import { asset, body, fault, json, listen, requireOrigin } from './web-http.mjs';
import { workspacePage } from './workspace-page.mjs';

export const walletOrigin = 'http://127.0.0.1:4174';
export function exact(value, keys) {
  if (!value || Array.isArray(value) || typeof value !== 'object' || Object.keys(value).sort().join(',') !== keys.slice().sort().join(',')) throw fault(400, 'Unexpected request fields.');
}
const requests = id => local(`desk/requests/${id}.json`);
const accepted = id => local(`desk/accepted/${id}.json`);
async function optional(path) { try { return await readJSON(path); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } }
export async function acceptOnce(request, hash, verify, persist, now = Date.now) {
  assert(now() < request.expires, 'Request expired.');
  const evidence = await verify(request, hash); if (!evidence) return null;
  assert(now() < request.expires, 'Request expired before confirmation.');
  await persist({ request, evidence }); return evidence;
}
async function readiness() {
  const [pin, build] = await Promise.allSettled([readPin(), loadBuild()]);
  const blockers = [];
  if (pin.status !== 'fulfilled') blockers.push('No valid trusted Preview deployment configured.');
  if (build.status !== 'fulfilled') blockers.push('Compiled contract and verifier keys unavailable.');
  if (blockers.length) return { ready: false, network: 'preview', blockers };
  try { const live = await snapshot(pin.value, build.value); return { ready: true, network: 'preview', address: pin.value.address, policies: pin.value.policies, height: live.block.height }; }
  catch (error) { return { ready: false, network: 'preview', blockers: [error.message] }; }
}
export async function startDesk(port = 4173) {
  return listen(port, () => '', async ({ request, response, path, origin }) => {
    if (request.method === 'GET' && path === '/') return asset(response, 'landing.html', 'text/html; charset=utf-8');
    if (request.method === 'GET' && path === '/app') return workspacePage(response, 'desk');
    if (request.method === 'GET' && path === '/landing.js') return asset(response, 'landing.js', 'text/javascript');
    if (request.method === 'GET' && path === '/atlas.svg') return asset(response, 'atlas.svg', 'image/svg+xml');
    if (request.method === 'GET' && path === '/desk.js') return asset(response, 'native-desk.js', 'text/javascript');
    if (request.method === 'GET' && path === '/api/status') return json(response, await readiness());
    if (request.method === 'GET' && path === '/api/network') {
      const { block } = await head(); return json(response, { network: 'preview', height: block.height, hash: block.hash, timestamp: block.timestamp });
    }
    if (request.method === 'POST') requireOrigin(request, origin);
    if (request.method === 'POST' && path === '/api/requests') {
      const { value } = await body(request); exact(value, ['policy']);
      const status = await readiness(); if (!status.ready) throw fault(503, status.blockers.join(' '));
      const pin = await readPin(); const current = await snapshot(pin, await loadBuild());
      const invitation = openRequest(pin, current, value.policy); await save(requests(invitation.challenge), invitation);
      return json(response, invitation, 201);
    }
    const match = /^\/api\/requests\/([0-9a-f]{64})(\/confirm)?$/.exec(path);
    if (!match) throw fault(404, 'Not found.');
    const [, id, confirm] = match; const invitation = await optional(requests(id)); if (!invitation) throw fault(404, 'Unknown request.');
    const prior = await optional(accepted(id));
    if (request.method === 'GET' && !confirm) return json(response, { request: invitation, evidence: prior?.evidence ?? null, expired: Date.now() >= invitation.expires });
    if (request.method !== 'POST' || !confirm) throw fault(405, 'Method not available.');
    if (prior) throw fault(409, 'Request already accepted.');
    const { value } = await body(request); exact(value, ['transactionHash']);
    if (!/^[0-9a-f]{64}$/.test(value.transactionHash)) throw fault(400, 'Expected the transaction hash from Lace.');
    try {
      const result = await acceptOnce(invitation, value.transactionHash,
        async (claim, hash) => verifyTransaction(claim, await readPin(), hash, await loadBuild()), record => save(accepted(id), record));
      return json(response, result ? { status: 'verified', evidence: result } : { status: 'pending' }, result ? 200 : 202);
    } catch (error) { throw fault(409, error.code === 'EEXIST' ? 'Request already accepted.' : error.message); }
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const desk = await startDesk(); console.log(`Midnight Preview desk: ${desk.origin}`);
}
