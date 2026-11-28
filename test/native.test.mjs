import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ContractDeploy, ContractState, Intent, LedgerParameters, Transaction } from '@midnight-ntwrk/ledger-v9';
import { ShieldedCoinPublicKey } from '@midnight-ntwrk/wallet-sdk-address-format';
import { bytes, matchAction, openRequest, validateRequest } from '../src/native-chain.mjs';
import { createHolder, credential, registryTree, save } from '../src/native-files.mjs';
import { acceptEnrollment, openEnrollment } from '../src/enrollment.mjs';
import { signedEnrollment } from './support/signed-enrollment.mjs';
import { hex, issuerBinding, newSecret } from '../src/protocol.ts';
import { holderInputs, inspectBalanced, laceCoin } from '../src/native-wallet.mjs';
import { acceptOnce, startDesk } from '../scripts/native-app.mjs';
import { startWallet } from '../scripts/native-wallet.mjs';

const random = () => hex(newSecret());
function scenario() {
  const { issuer, holder, approval } = signedEnrollment();
  const pin = { network: 'preview', address: random(), issuer: hex(issuerBinding(bytes(issuer.secret))), policies: issuer.policies,
    verifierKeys: { proveResidency: random(), publishRoot: random() } };
  acceptEnrollment(issuer, approval);
  const pass = credential(issuer, holder.holder, issuer.policies[0].scope, pin);
  const version = random(); const base = { version, root: hex(registryTree(issuer).root), block: { height: 11, hash: random() }, has: () => false };
  const request = openRequest(pin, base, issuer.policies[0].id); const receipt = validateRequest(request, pin);
  const current = { ...base, block: { height: 14, hash: random() }, lastReceipt: receipt, has: value => value === receipt };
  const hash = random(); const action = { __typename: 'ContractCall', address: pin.address, entryPoint: 'proveResidency', state: 'action-state' };
  const tx = { hash, __typename: 'RegularTransaction', block: { height: 13, hash: random(), timestamp: Date.now() }, transactionResult: { status: 'SUCCESS', segments: null }, contractActions: [action] };
  const read = raw => { assert.equal(raw, 'action-state'); return current; };
  return { pin, request, hash, tx, current, receipt, read, base, pass, holder, issuer };
}
test('only a successful indexed call that wrote the expected receipt produces evidence', () => {
  const { request, pin, hash, tx, current, receipt, read } = scenario();
  const check = (rows, state = current, decode = read) => matchAction(request, pin, hash, rows, state, decode);
  assert.equal(check([]), null); assert.equal(check([tx]).receipt, receipt); assert.equal(check([tx]).blockHash, tx.block.hash);
  for (const mutation of [ { hash: random() }, { __typename: 'SystemTransaction' }, { transactionResult: { status: 'PARTIAL_SUCCESS' } },
    { transactionResult: { status: 'FAILURE' } }, { transactionResult: { status: 'SUCCESS', segments: [{ success: false }] } },
    { contractActions: [] }, { contractActions: tx.contractActions.concat(tx.contractActions) }, { block: { ...tx.block, height: request.afterHeight } },
    { block: { ...tx.block, timestamp: request.opened - 1 } }, { block: { ...tx.block, timestamp: request.expires } }, { block: { ...tx.block, height: current.block.height + 1 } } ]) assert.throws(() => check([{ ...tx, ...mutation }]));
  for (const change of [{ __typename: 'ContractUpdate' }, { address: random() }, { entryPoint: 'publishRoot' }]) {
    assert.throws(() => check([{ ...tx, contractActions: [{ ...tx.contractActions[0], ...change }] }]));
  }
  assert.throws(() => check([tx, tx])); assert.throws(() => check([tx], { ...current, has: () => false }));
  assert.throws(() => check([tx], { ...current, version: random() }));
  assert.throws(() => check([tx], current, () => ({ ...current, lastReceipt: random() })), /did not write/);
  assert.throws(() => check([tx], current, () => ({ ...current, has: () => false })));
});
test('request binds nonce, deployment, issuer, policy, version, start block and expiry', () => {
  const { request, pin, base } = scenario(); assert.notEqual(openRequest(pin, base, request.policy).challenge, request.challenge);
  for (const change of [{ nonce: random() }, { challenge: random() }, { address: random() }, { issuer: random() }, { policy: 'other' },
    { network: 'preprod' }, { version: random() }, { expires: request.expires + 1 }, { afterHeight: 1 }]) assert.throws(() => validateRequest({ ...request, ...change }, pin));
});
test('issuer enrollment produces a private path, not a holder secret; mismatched holders, paths and policies fail', () => {
  const { request, pin, base, pass, holder, issuer } = scenario(); assert(!JSON.stringify(pass).includes(holder.secret));
  assert.equal(holderInputs(request, pin, base, holder, pass).length, 7);
  for (const change of [{ holder: random() }, { root: random() }, { siblings: [] }, { siblingsOnLeft: ['false', false] },
    { opening: random() }, { scope: 'wrong' }, { issuer: random() }, { address: random() }, { network: 'other' }]) {
    assert.throws(() => holderInputs(request, pin, base, holder, { ...pass, ...change }));
  }
  assert.throws(() => holderInputs(request, pin, base, createHolder(), pass));
  assert.throws(() => holderInputs(request, pin, { ...base, version: random() }, holder, pass));
  assert.throws(() => holderInputs(request, pin, { ...base, has: () => true }, holder, pass));
  assert.throws(() => openEnrollment(issuer, holder.holder, pass.scope)); assert.throws(() => openEnrollment(issuer, random(), 'unknown'));
  issuer.entries.splice(0, 1); assert.notEqual(hex(registryTree(issuer).root), pass.root);
});
test('confirmation cannot be committed after expiry or accepted twice concurrently', async () => {
  const { request, hash } = scenario(); const dir = await mkdtemp(join(tmpdir(), 'safeaddr-evidence-')); const output = join(dir, 'public.json');
  const persist = item => save(output, item); const verify = async () => ({ transactionHash: hash });
  const results = await Promise.allSettled([acceptOnce(request, hash, verify, persist), acceptOnce(request, hash, verify, persist)]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.find(result => result.status === 'rejected').reason.code, 'EEXIST');
  let ticks = 0; await assert.rejects(acceptOnce(request, hash, verify, assert.fail, () => ++ticks === 1 ? request.opened : request.expires), /expired/);
  assert.equal(await acceptOnce(request, hash, async () => null, assert.fail), null);
});
test('Lace Preview keys and finalized deployment hash use the real wallet and ledger codecs', async () => {
  const key = ShieldedCoinPublicKey.fromHexString(random()); const encode = net => ShieldedCoinPublicKey.codec.encode(net, key).asString();
  assert.equal(laceCoin(encode('preview')), key.toHexString()); assert.throws(() => laceCoin(encode('preprod')));
  const deploy = new ContractDeploy(new ContractState()); const ttl = new Date(Date.now() + 100000);
  const tx = Transaction.fromParts('preview', undefined, undefined, Intent.new(ttl).addDeploy(deploy));
  const proven = await tx.prove({ prove: assert.fail, check: assert.fail, lookupKey: assert.fail }, LedgerParameters.initialParameters().transactionCostModel.runtimeCostModel);
  const finalized = proven.bind(); const encoded = Buffer.from(finalized.serialize()).toString('hex');
  assert.equal(inspectBalanced(encoded, { operation: 'deploy', address: deploy.address }).hash, finalized.transactionHash());
  assert.throws(() => inspectBalanced(encoded, { operation: 'deploy', address: random() }));
});
test('running services expose no demo issuer or secret API and reject cross-origin writes', async context => {
  const desk = await startDesk(0); const wallet = await startWallet(0); context.after(() => Promise.all([desk, wallet].map(item => new Promise(resolve => item.server.close(resolve)))));
  const get = async (instance, path) => fetch(instance.origin + path);
  const home = await get(desk, '/'); assert.equal(home.status, 200); const landing = await home.text();
  assert.match(landing, /id="hero-title"/); assert.match(landing, /href="\/app">Open app/); assert.doesNotMatch(landing, /id="policy"/);
  const workspace = await get(desk, '/app'); assert.equal(workspace.status, 200); const deskHtml = await workspace.text();
  assert.match(deskHtml, /id="policy"/); assert.match(deskHtml, /<h1>Ask for proof<\/h1>/);
  const residentHtml = await (await get(wallet, '/')).text(); assert.match(residentHtml, /<h1>My invitation<\/h1>/);
  assert.doesNotMatch(residentHtml, /id="(?:source-pem|operation|enrollment)"/);
  const issuer = await startWallet(0, true); context.after(() => new Promise(resolve => issuer.server.close(resolve)));
  const issuerHtml = await (await get(issuer, '/')).text(); assert.match(issuerHtml, /<h1>Add residents<\/h1>/); assert.match(issuerHtml, /id="source-pem"/);
  assert.match(landing, /<nav class="topnav" aria-label="Product guide">/);
  assert.match(landing, /href="http:\/\/127\.0\.0\.1:4174\/">My invitation/);
  assert.match(landing, /href="http:\/\/127\.0\.0\.1:4175\/">Add residents/);
  assert.doesNotMatch(landing, /class="workspace-picker"/);
  for (const [html, role, label, sections] of [
    [deskHtml, 'desk', 'Service desk', ['invite-title', 'receipt-title', 'chain-title']],
    [residentHtml, 'resident', 'Resident', ['review-title', 'send-title']],
    [issuerHtml, 'issuer', 'Membership staff', ['enroll-title', 'review-title', 'send-title']],
  ]) {
    assert.doesNotMatch(html, /class="topnav"|class="mobile-menu"/);
    assert.ok(html.includes(`aria-current="page">${label}<small>Current</small>`));
    assert.ok(!html.includes(`data-workspace-link="${role}"`));
    const shortcuts = html.match(/<nav class="task-links"[^>]*>(.*?)<\/nav>/s)[1];
    assert.deepEqual([...shortcuts.matchAll(/href="#([\w-]+)"/g)].map(match => match[1]), sections);
    for (const id of sections) assert.ok(html.includes(`id="${id}" tabindex="-1"`));
    for (const [key, href] of Object.entries({ desk: 'http://127.0.0.1:4173/app', resident: 'http://127.0.0.1:4174/', issuer: 'http://127.0.0.1:4175/' })) {
      if (key !== role) assert.ok(html.includes(`href="${href}" data-workspace-link="${key}"`));
    }
    assert.match(html, /href="http:\/\/127\.0\.0\.1:4173\/" aria-label="Incola home"/);
  }
  assert.match(deskHtml, /id="chain-state"/); assert.match(deskHtml, /id="chain-receipt" hidden/);
  for (const site of [desk, wallet, issuer]) for (const path of ['/workspace.css', '/workspace-nav.js', '/motion.js']) assert.equal((await get(site, path)).status, 200);
  for (const path of ['/api/seed', '/api/reset', '/api/credential', '/.safeaddress/issuer.json', '/api/registry']) assert.equal((await get(desk, path)).status, 404);
  const post = (site, path, origin, value) => fetch(site.origin + path, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(value) });
  assert.equal((await post(desk, '/api/requests', 'https://untrusted.invalid', { policy: 'test' })).status, 403);
  assert.equal((await post(desk, '/api/requests', desk.origin, { policy: 'test', holderSecret: random() })).status, 400);
  assert.equal((await post(wallet, '/api/prepare', wallet.origin, { operation: 'deploy', coin: '', challenge: null })).status, 403);
  assert.equal((await post(wallet, '/api/enrollment/audit', wallet.origin, {})).status, 403);
  assert.equal((await get(wallet, '/api/status')).status, 200);
});
