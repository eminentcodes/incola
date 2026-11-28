import { link, mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { credentialLeaf, credentialTree, hex, holderBinding, issuerBinding, label, newSecret } from './protocol.ts';
import { assert, bytes, network, policies, validatePin } from './native-chain.mjs';
import { attestedOpening, issuerSource, sourceIdentity } from './enrollment.mjs';

export const home = resolve(process.env.SAFEADDRESS_HOME || '.safeaddress');
export const local = name => resolve(home, name);
export const pinPath = process.env.SAFEADDRESS_PIN || local('deployment.json');
export async function readJSON(path) { return JSON.parse(await readFile(path, 'utf8')); }
export async function saveText(path, text) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const staging = `${path}.${randomUUID()}.tmp`;
  await writeFile(staging, text, { flag: 'wx', mode: 0o600 });
  try { await link(staging, path); } finally { await unlink(staging); }
}
export const save = (path, data) => saveText(path, JSON.stringify(data, null, 2) + '\n');
export const readPin = async () => validatePin(await readJSON(pinPath));
export function registryTree(issuer) {
  issuerSource(issuer);
  return credentialTree(issuer.entries.map(item => credentialLeaf(label(item.scope), bytes(item.holder), attestedOpening(issuer, item))));
}
export function auditRegistry(issuer) {
  const tree = registryTree(issuer);
  return { status: 'local-staged-root', source: issuerSource(issuer).fingerprint, issuer: hex(issuerBinding(bytes(issuer.secret))),
    scopes: [...new Set(issuer.policies.map(item => item.scope))], activeCredentials: issuer.entries.length, root: hex(tree.root) };
}
export function createIssuer(list, sourcePublicKey) {
  return { format: 'safeaddr/issuer/v2', secret: hex(newSecret()), policies: policies(list), sourcePublicKey: sourceIdentity(sourcePublicKey).pem, entries: [], pending: [] };
}
export function createHolder() { const secret = newSecret(); return { secret: hex(secret), holder: hex(holderBinding(secret)) }; }
export function credential(issuer, holder, scope, pin) {
  const index = issuer.entries.findIndex(item => item.holder === holder && item.scope === scope);
  assert(index >= 0, 'No such membership.'); const tree = registryTree(issuer); const path = tree.path(index);
  assert(hex(issuerBinding(bytes(issuer.secret))) === pin.issuer, 'Issuer does not match deployment.');
  return { network, address: pin.address, issuer: pin.issuer, holder, scope, opening: hex(attestedOpening(issuer, issuer.entries[index])), root: hex(tree.root), siblings: path.siblings.map(hex), siblingsOnLeft: path.siblingsOnLeft };
}
export async function changeRegistry(change) {
  const lock = await open(local('issuer.lock'), 'wx', 0o600);
  try {
    const issuer = await readJSON(local('issuer.json')); issuerSource(issuer); const result = change(issuer);
    const stage = local(`issuer-${hex(newSecret())}.tmp`); await save(stage, issuer); await rename(stage, local('issuer.json')); return result;
  } finally { await lock.close(); await unlink(local('issuer.lock')); }
}
