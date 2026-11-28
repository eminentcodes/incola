import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { test } from 'node:test';
import { createDemoIssuer } from './support/demo-issuer.ts';
import { createIssuanceDesk, signApproval } from './support/issuer-approval.ts';
import { holderBinding, newSecret } from '../src/protocol.ts';

const holderKeys = { school: holderBinding(newSecret()), library: holderBinding(newSecret()) };
const enrollment = { status: 'verified', city: 'river', district: 'river-north', holderKeys } as const;

test('an independent issuer accepts one signed approval, bound to its challenge, holder and policy', () => {
  const source = generateKeyPairSync('ed25519');
  const desk = createIssuanceDesk(source.publicKey);
  const request = desk.open('library', holderKeys.library);
  const other = desk.open('library', holderKeys.library);
  const signature = signApproval(request, source.privateKey);
  assert.throws(() => desk.redeem(other.challenge, signature), /Invalid source signature/);
  for (const changed of [{ ...request, service: 'school' as const }, { ...request, holder: '0'.repeat(64) }]) {
    assert.throws(() => desk.redeem(request.challenge, signApproval(changed, source.privateKey)), /Invalid source signature/);
  }
  const stranger = generateKeyPairSync('ed25519');
  assert.throws(() => desk.redeem(request.challenge, signApproval(request, stranger.privateKey)), /Invalid source signature/);
  assert.equal(desk.redeem(request.challenge, signature).scope, 'city:river');
  assert.throws(() => desk.redeem(request.challenge, signature), /used or expired/);
});

test('a correctly signed but expired approval cannot issue a credential', () => {
  const source = generateKeyPairSync('ed25519');
  let time = 0;
  const desk = createIssuanceDesk(source.publicKey, () => time);
  const request = desk.open('school', holderKeys.school);
  const signature = signApproval(request, source.privateKey);
  time = 120_000;
  assert.throws(() => desk.redeem(request.challenge, signature), /used or expired/);
});

test('issuer uses the enrolled holder key and releases only the requested area', () => {
  const issuer = createDemoIssuer(new Map([['resident', enrollment]]));
  const credential = issuer.issue('resident', 'library');
  assert.deepEqual(Object.keys(credential).sort(), ['holderKey', 'opening', 'scope']);
  assert.deepEqual(credential.holderKey, holderKeys.library);
  assert.equal(credential.scope, 'city:river');
  assert.notDeepEqual(credential.opening, issuer.issue('resident', 'library').opening);
});

test('unknown, pending, and withdrawn enrollments cannot obtain a credential', () => {
  for (const status of ['pending', 'withdrawn'] as const) {
    const issuer = createDemoIssuer(new Map([['resident', { ...enrollment, status }]]));
    assert.throws(() => issuer.issue('resident', 'library'), /No verified enrollment/);
    assert.throws(() => issuer.issue('stranger', 'library'), /No verified enrollment/);
  }
});

test('after moving districts the issuer can attest to the city but not the old district', () => {
  const issuer = createDemoIssuer(new Map([['resident', { ...enrollment, district: 'river-south' }]]));
  assert.throws(() => issuer.issue('resident', 'school'), /does not cover/);
  assert.equal(issuer.issue('resident', 'library').scope, 'city:river');
});
