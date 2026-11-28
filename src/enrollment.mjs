import { createHash, createPublicKey, sign, verify } from 'node:crypto';
import { assert, bytes, network } from './native-chain.mjs';
import { hex, issuerBinding, newSecret } from './protocol.ts';

const domain = 'safeaddr/residence-attestation/v1';
const ttl = 10 * 60000;
const fields = ['type', 'network', 'issuer', 'source', 'holder', 'scope', 'nonce', 'issuedAt', 'expiresAt'];
function exact(value, names) {
  assert(value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name)), 'Unexpected attestation fields.');
}
export function sourceIdentity(pem) {
  assert(typeof pem === 'string' && pem.trim().startsWith('-----BEGIN PUBLIC KEY-----') && !pem.includes('PRIVATE KEY'), 'Expected a public SPKI PEM, not a private key.');
  const key = createPublicKey(pem); assert(key.asymmetricKeyType === 'ed25519', 'Expected an Ed25519 record-source key.');
  const fingerprint = createHash('sha256').update(key.export({ type: 'spki', format: 'der' })).digest('hex');
  return { key, fingerprint, pem: key.export({ type: 'spki', format: 'pem' }) };
}
function message(request) {
  exact(request, fields);
  assert(request.type === domain && request.network === network, 'Wrong attestation type or network.');
  for (const name of ['issuer', 'source', 'holder', 'nonce']) bytes(request[name]);
  assert(typeof request.scope === 'string' && /^[a-z0-9][a-z0-9:_-]{0,31}$/.test(request.scope), 'Invalid attested scope.');
  assert(Number.isSafeInteger(request.issuedAt) && request.issuedAt > 0 && Number.isSafeInteger(request.expiresAt) && request.expiresAt === request.issuedAt + ttl, 'Invalid attestation validity interval.');
  return Buffer.from(JSON.stringify(fields.map(name => request[name])));
}
function inWindow(request, now) {
  assert(Number.isSafeInteger(now) && request.issuedAt <= now && now < request.expiresAt, 'Enrollment request expired or not yet valid.');
}
function audience(issuer) { return hex(issuerBinding(bytes(issuer.secret))); }
export function issuerSource(issuer) {
  assert(issuer?.format === 'safeaddr/issuer/v2' && Array.isArray(issuer.pending) && Array.isArray(issuer.entries), 'Unsigned or obsolete issuer profile; initialize a new issuer and re-enroll.');
  return sourceIdentity(issuer.sourcePublicKey);
}
export function openEnrollment(issuer, holder, scope, now = Date.now()) {
  const source = issuerSource(issuer); bytes(holder);
  assert(issuer.policies.some(item => item.scope === scope), 'Scope is not configured.');
  assert(issuer.entries.length < 4 && !issuer.entries.some(entry => entry.holder === holder && entry.scope === scope), 'Registry full or membership already exists.');
  const pending = issuer.pending.filter(item => item.expiresAt > now);
  const existing = pending.find(item => item.holder === holder && item.scope === scope);
  if (existing) return { ...existing };
  assert(pending.length < 64, 'Enrollment challenge queue is full.');
  const request = { type: domain, network, issuer: audience(issuer), source: source.fingerprint, holder, scope, nonce: hex(newSecret()), issuedAt: now, expiresAt: now + ttl };
  message(request); issuer.pending = [...pending, { ...request }]; return request;
}
export function signEnrollment(request, privateKey, expected, now = Date.now()) {
  const payload = message(request); inWindow(request, now);
  assert(privateKey?.type === 'private' && privateKey.asymmetricKeyType === 'ed25519', 'Expected the source private Ed25519 key.');
  const source = sourceIdentity(createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }));
  assert(source.fingerprint === request.source && request.issuer === expected.issuer && request.holder === expected.holder && request.scope === expected.scope, 'Request does not match the record source or the independently checked enrollment.');
  return { request: { ...request }, signature: sign(null, payload, privateKey).toString('hex') };
}
function verifyApproval(issuer, approval, at) {
  exact(approval, ['request', 'signature']); const request = approval.request; const payload = message(request);
  inWindow(request, at); const source = issuerSource(issuer);
  assert(request.issuer === audience(issuer) && request.source === source.fingerprint && issuer.policies.some(item => item.scope === request.scope), 'Attestation belongs to another issuer, record source or scope.');
  assert(typeof approval.signature === 'string' && /^[a-f0-9]{128}$/.test(approval.signature) && verify(null, payload, source.key, Buffer.from(approval.signature, 'hex')), 'Invalid record-source signature.');
}
export function acceptEnrollment(issuer, approval, now = Date.now()) {
  verifyApproval(issuer, approval, now);
  const request = approval.request; const index = issuer.pending.findIndex(item => item.nonce === request.nonce);
  assert(index !== -1 && message(issuer.pending[index]).equals(message(request)), 'Unknown, changed or already consumed enrollment request.');
  assert(issuer.entries.length < 4 && !issuer.entries.some(entry => entry.holder === request.holder && entry.scope === request.scope), 'Registry full or membership already exists.');
  issuer.entries.push({ holder: request.holder, scope: request.scope, approval: structuredClone(approval), blind: hex(newSecret()), acceptedAt: now });
  issuer.pending.splice(index, 1);
}
export function attestedOpening(issuer, entry) {
  verifyApproval(issuer, entry.approval, entry.acceptedAt);
  const { request, signature } = entry.approval;
  assert(entry.holder === request.holder && entry.scope === request.scope, 'Stored credential disagrees with the attested holder or scope.');
  return new Uint8Array(createHash('sha256').update('safeaddr/attested-opening/v1\0').update(bytes(entry.blind)).update(Buffer.from(signature, 'hex')).update(message(request)).digest());
}
