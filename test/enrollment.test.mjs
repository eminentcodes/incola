import assert from 'node:assert/strict';
import { execFile, fork } from 'node:child_process';
import { once } from 'node:events';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { acceptEnrollment, openEnrollment, signEnrollment, sourceIdentity } from '../src/enrollment.mjs';
import { createHolder, credential, registryTree } from '../src/native-files.mjs';
import { hex, newSecret } from '../src/protocol.ts';
import { signedEnrollment } from './support/signed-enrollment.mjs';

test('issuer verifies the signed scope and holder before staging anything; rejection leaves the original challenge usable', () => {
  const setup = signedEnrollment(); const { issuer, request, approval, source, expected } = setup;
  const original = structuredClone(issuer); const other = signedEnrollment();
  assert.throws(() => signEnrollment(request, other.source.privateKey, expected));
  assert.throws(() => signEnrollment(request, source.privateKey, { ...expected, scope: 'another-area' }));
  for (const changed of [{ holder: other.holder.holder }, { scope: 'other' }, { nonce: hex(newSecret()) }, { source: other.request.source },
    { network: 'mainnet' }, { issuer: other.request.issuer }, { issuedAt: request.issuedAt - 1 }, { extra: 'unexpected' }]) {
    assert.throws(() => acceptEnrollment(issuer, { ...approval, request: { ...request, ...changed } }));
  }
  assert.throws(() => acceptEnrollment(issuer, { ...approval, signature: other.approval.signature }), /signature/);
  assert.throws(() => acceptEnrollment(issuer, { ...approval, signature: '00'.repeat(64) }), /signature/);
  assert.throws(() => acceptEnrollment(issuer, { ...approval, sourcePublicKey: issuer.sourcePublicKey }), /fields/);
  assert.deepEqual(issuer, original); acceptEnrollment(issuer, approval); assert.equal(issuer.entries.length, 1); assert.equal(issuer.pending.length, 0);
  assert.throws(() => acceptEnrollment(issuer, approval), /consumed/);
  issuer.entries.length = 0; assert.throws(() => acceptEnrollment(issuer, approval), /consumed/);
});
test('source and issuer enforce time bounds; an outstanding challenge is recoverable and an expired one can be replaced', () => {
  const { issuer, holder, approval, request, scope, source, expected } = signedEnrollment();
  assert.deepEqual(openEnrollment(issuer, holder.holder, scope, request.issuedAt), request);
  for (const time of [request.issuedAt - 1, request.expiresAt]) {
    assert.throws(() => signEnrollment(request, source.privateKey, expected, time), /expired|valid/);
    assert.throws(() => acceptEnrollment(issuer, approval, time), /expired|valid/);
  }
  const fresh = openEnrollment(issuer, holder.holder, scope, request.expiresAt); assert.notEqual(fresh.nonce, request.nonce);
  assert.throws(() => acceptEnrollment(issuer, approval, request.issuedAt), /consumed/);
  const copied = { ...fresh, nonce: hex(newSecret()) }; const signed = signEnrollment(copied, source.privateKey, expected, fresh.issuedAt);
  assert.throws(() => acceptEnrollment(issuer, signed, fresh.issuedAt), /consumed/);
});
test('membership binds the private attestation and random blind; the credential discloses neither', () => {
  const { issuer, holder, approval, scope, request } = signedEnrollment(); const emptyRoot = hex(registryTree(issuer).root);
  acceptEnrollment(issuer, approval); const root = hex(registryTree(issuer).root); assert.notEqual(root, emptyRoot);
  const pass = credential(issuer, holder.holder, scope, { address: hex(newSecret()), issuer: request.issuer });
  assert.deepEqual(Object.keys(pass).sort(), ['network','address','issuer','holder','scope','opening','root','siblings','siblingsOnLeft'].sort());
  const text = JSON.stringify(pass); for (const hidden of [approval.signature, request.nonce, request.source, issuer.entries[0].blind, holder.secret]) assert(!text.includes(hidden));
  for (const change of [entry => { entry.holder = createHolder().holder; }, entry => { entry.scope = 'different-area'; },
    entry => { entry.approval.signature = '00'.repeat(64); }, entry => { entry.acceptedAt = request.expiresAt; }, entry => { delete entry.approval; }]) {
    const copy = structuredClone(issuer); change(copy.entries[0]); assert.throws(() => registryTree(copy));
  }
  const changed = structuredClone(issuer); changed.entries[0].blind = hex(newSecret()); assert.notEqual(hex(registryTree(changed).root), root);
  assert.throws(() => registryTree({ entries: [] }), /obsolete/);
  assert.throws(() => sourceIdentity(generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' })), /public/);
});
test('real source and registry commands: separate keys, persisted one-time redemption, offline audit and revoke', async context => {
  const parent = resolve(tmpdir()); const work = await mkdtemp(join(parent, 'safeaddr-attestation-test-'));
  assert.equal(dirname(work), parent); assert(basename(work).startsWith('safeaddr-attestation-test-')); context.after(() => rm(work, { recursive: true, force: true }));
  const execute = promisify(execFile);
  const cli = async (role, script, ...args) => {
    const env = { ...process.env, SAFEADDRESS_HOME: join(work, role) }; delete env.SAFEADDRESS_SOURCE_KEY; delete env.SAFEADDRESS_PIN;
    const result = await execute(process.execPath, [fileURLToPath(new URL(`../scripts/${script}.mjs`, import.meta.url)), ...args], { cwd: work, env, windowsHide: true }); return result.stdout;
  };
  const record = (...args) => cli('source', 'record-source', ...args); const registry = (...args) => cli('issuer', 'registry', ...args);
  await record('keygen'); await record('public', 'source.pem'); await registry('issuer', 'source.pem', 'test-policy', 'test-area');
  await cli('holder', 'registry', 'holder'); const { holder } = JSON.parse(await readFile(join(work, 'holder', 'holder.json'), 'utf8'));
  const before = JSON.parse(await registry('audit'));
  await assert.rejects(registry('enroll', holder, 'test-area', '--residency-checked'));
  await registry('challenge', holder, 'test-area', 'request.json');
  await assert.rejects(record('approve', 'request.json', before.issuer, holder, 'wrong-area', 'approval.json'));
  await record('approve', 'request.json', before.issuer, holder, 'test-area', 'approval.json');
  const attempts = await Promise.allSettled([registry('enroll', 'approval.json'), registry('enroll', 'approval.json')]);
  assert.equal(attempts.filter(item => item.status === 'fulfilled').length, 1); const staged = JSON.parse(await registry('audit'));
  assert.equal(staged.status, 'local-staged-root'); assert.equal(staged.activeCredentials, 1); assert.notEqual(staged.root, before.root);
  await registry('revoke', holder, 'test-area'); await assert.rejects(registry('enroll', 'approval.json'), /consumed/);
  assert.deepEqual(JSON.parse(await registry('audit')), before);
});
test('issuer HTTP setup, signed approval and audit work without a deployment; other origins cannot enroll', async context => {
  const parent = resolve(tmpdir()); const work = await mkdtemp(join(parent, 'safeaddr-issuer-http-'));
  assert.equal(dirname(work), parent); assert(basename(work).startsWith('safeaddr-issuer-http-'));
  const child = fork(new URL('./support/issuer-agent.mjs', import.meta.url), [], { env: { ...process.env, SAFEADDRESS_HOME: work }, silent: true });
  const exited = once(child, 'exit'); context.after(async () => { if (child.connected) child.disconnect(); await exited; await rm(work, { recursive: true, force: true }); });
  const origin = await Promise.race([once(child, 'message').then(([item]) => item), exited.then(() => { throw new Error('Issuer agent stopped before listening.'); })]);
  const post = (name, value, sender = origin) => fetch(`${origin}/api/enrollment/${name}`, { method: 'POST', headers: { origin: sender, 'content-type': 'application/json' }, body: JSON.stringify(value) });
  assert.equal((await post('audit', {})).status, 503);
  const { source, holder, scope, policy } = signedEnrollment(); const identity = sourceIdentity(source.publicKey.export({ type: 'spki', format: 'pem' }));
  const setup = { sourcePublicKey: identity.pem, fingerprint: identity.fingerprint, policy, scope };
  assert.equal((await post('setup', { ...setup, fingerprint: hex(newSecret()) })).status, 422);
  assert.equal((await post('setup', setup, 'https://untrusted.invalid')).status, 403);
  const created = await post('setup', setup); assert.equal(created.status, 201); const before = await created.json();
  assert.equal((await post('setup', setup)).status, 409); const opened = await post('open', { holder: holder.holder, scope }); assert.equal(opened.status, 201);
  const request = await opened.json(); const approval = signEnrollment(request, source.privateKey, { issuer: before.issuer, holder: holder.holder, scope });
  assert.equal((await post('redeem', { approval: { ...approval, signature: '00'.repeat(64) } })).status, 422);
  const accepted = await post('redeem', { approval }); assert.equal(accepted.status, 200); const staged = await accepted.json();
  assert.equal(staged.activeCredentials, 1); assert.equal(staged.status, 'local-staged-root'); assert.notEqual(staged.root, before.root);
  for (const privateValue of [holder.secret, holder.holder, request.nonce, approval.signature]) assert(!JSON.stringify(staged).includes(privateValue));
  assert.equal((await post('redeem', { approval })).status, 422); assert.deepEqual(await (await post('audit', {})).json(), staged);
});
