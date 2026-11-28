import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFixture } from './support/fixtures.ts';
import { createLocalContractModel, createVerifier } from './support/local-flow.ts';
import { credentialTree, label, newSecret, residencyInput, rootFromPath } from './support/protocol.ts';

function setup() {
  const fixture = createFixture();
  return { ...fixture, model: createLocalContractModel(fixture.issuerSecret, fixture.original.root) };
}

test('all four private paths reconstruct the same root', () => {
  const leaves = Array.from({ length: 4 }, newSecret);
  const tree = credentialTree(leaves);
  leaves.forEach((leaf, index) => assert.deepEqual(rootFromPath(leaf, tree.path(index)), tree.root));
  assert.throws(() => tree.path(4), /No active credential/);
  assert.throws(() => credentialTree([...leaves, newSecret()]), /four active credentials/);
});

test('confirms a matching proof receipt once, not a different request or service', () => {
  const state = setup();
  const verifier = createVerifier();
  const request = verifier.open('school');
  const unrelated = verifier.open('library');
  state.model.proveResidency(residencyInput('library', request, state.library, state.librarySecret, state.original.path(1)));
  assert.equal(verifier.confirm(request, state.model.snapshot()), false);
  const input = residencyInput('school', request, state.school, state.schoolSecret, state.original.path(0));
  state.model.proveResidency(input);
  assert.equal(verifier.confirm(unrelated, state.model.snapshot()), false);
  assert.equal(verifier.confirm(request, state.model.snapshot()), true);
  assert.equal(verifier.confirm(request, state.model.snapshot()), false);
  assert.throws(() => state.model.proveResidency(input), /Request already proved/);
});

test('rejects mismatched scope, unknown policy, forged opening and wrong holder', () => {
  const state = setup();
  const valid = residencyInput('school', newSecret(), state.school, state.schoolSecret, state.original.path(0));
  assert.throws(() => state.model.proveResidency({ ...valid, policy: label('library-residency') }), /Scope does not satisfy/);
  assert.throws(() => state.model.proveResidency({ ...valid, policy: label('arbitrary-area') }), /Unknown service/);
  assert.throws(() => state.model.proveResidency({ ...valid, opening: newSecret() }), /Credential is not active/);
  assert.throws(() => state.model.proveResidency({ ...valid, holderSecret: newSecret() }), /Credential is not active/);
});

test('only the issuer can rotate a root from the current registry version', () => {
  const state = setup();
  const previous = state.model.snapshot().version;
  assert.throws(() => state.model.publishRoot(newSecret(), previous, state.afterMove.root), /Not the issuer/);
  assert.throws(() => state.model.publishRoot(state.issuerSecret, previous, state.original.root), /Root did not change/);
  state.model.publishRoot(state.issuerSecret, previous, state.afterMove.root);
  assert.throws(() => state.model.publishRoot(state.issuerSecret, previous, state.original.root), /Registry version changed/);
  assert.notDeepEqual(state.model.snapshot().version, previous);
});

test('revokes only the district credential and invalidates old, unaccepted receipts', () => {
  const state = setup();
  const verifier = createVerifier();
  const schoolRequest = verifier.open('school');
  const schoolInput = residencyInput('school', schoolRequest, state.school, state.schoolSecret, state.original.path(0));
  state.model.proveResidency(schoolInput);
  state.model.publishRoot(state.issuerSecret, state.model.snapshot().version, state.afterMove.root);
  assert.equal(verifier.confirm(schoolRequest, state.model.snapshot()), false);
  assert.throws(() => state.model.proveResidency({ ...schoolInput, challenge: verifier.open('school') }), /not active/);

  const libraryRequest = verifier.open('library');
  const libraryInput = residencyInput('library', libraryRequest, state.library, state.librarySecret, state.original.path(1));
  assert.throws(() => state.model.proveResidency(libraryInput), /not active/);
  state.model.proveResidency({ ...libraryInput, membership: state.afterMove.path(0) });
  assert.equal(verifier.confirm(libraryRequest, state.model.snapshot()), true);
});

test('never accepts a receipt at or after the request expiry', () => {
  const state = setup();
  let time = 1_000;
  const verifier = createVerifier(() => time, 50);
  const request = verifier.open('school');
  state.model.proveResidency(residencyInput('school', request, state.school, state.schoolSecret, state.original.path(0)));
  time += 50;
  assert.equal(verifier.confirm(request, state.model.snapshot()), false);
});

test('restoring a prior root does not revive an old receipt', () => {
  const state = setup();
  const verifier = createVerifier();
  const request = verifier.open('school');
  const input = residencyInput('school', request, state.school, state.schoolSecret, state.original.path(0));
  state.model.proveResidency(input);
  const firstVersion = state.model.snapshot().version;
  state.model.publishRoot(state.issuerSecret, firstVersion, state.afterMove.root);
  state.model.publishRoot(state.issuerSecret, state.model.snapshot().version, state.original.root);
  assert.notDeepEqual(state.model.snapshot().version, firstVersion);
  assert.equal(verifier.confirm(request, state.model.snapshot()), false);
});
