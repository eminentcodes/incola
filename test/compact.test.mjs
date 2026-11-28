import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { createCircuitContext, createConstructorContext, sampleContractAddress } from '@midnight-ntwrk/compact-runtime';
import { createFixture } from './support/fixtures.ts';
import { createVerifier } from './support/local-flow.ts';
import { residencyPreimage } from '../src/local-prover.ts';
import { initialVersion, issuerBinding, label, newSecret, residencyInput, residencyReceipt, versionAfter } from './support/protocol.ts';

const output = process.env.SAFEADDRESS_COMPACT_CHECK === '1' ? 'safe-address-check' : 'safe-address';
const compiled = new URL(`../contracts/managed/${output}/contract/index.js`, import.meta.url);

test('compiled Compact circuits confirm two scopes and revoke only the district', async () => {
  assert(existsSync(compiled), 'Run npm run compile:compact first');
  const { Contract, ledger } = await import(compiled.href);
  const contract = new Contract({});
  const fixture = createFixture();
  const verifier = createVerifier();
  const coin = '0'.repeat(64);
  const address = sampleContractAddress();
  const start = await contract.initialState(createConstructorContext({}, coin), issuerBinding(fixture.issuerSecret), fixture.original.root,
    label('school-residency'), label('district:river-north'), label('library-residency'), label('city:river'));
  let context = createCircuitContext({
    circuitId: 'proveResidency', contractAddress: address, coinPublicKeyOrZswapState: coin,
    contractState: start.currentContractState, privateState: {},
  });

  const at = (circuitId) => createCircuitContext({ circuitId, contractAddress: address, coinPublicKeyOrZswapState: coin,
    contractState: context.callContext.currentQueryContext.state, privateState: {} });
  const publicState = () => ledger(context.callContext.currentQueryContext.state);
  const snapshot = () => {
    const state = publicState();
    return { version: state.registryVersion, hasReceipt: (receipt) => state.receipts.member(receipt) };
  };
  const prove = (input) => contract.impureCircuits.proveResidency(at('proveResidency'), input.policy, input.challenge,
    input.scope, input.holderSecret, input.opening, input.membership.siblings, input.membership.siblingsOnLeft);

  assert.deepEqual(publicState().activeRoot, fixture.original.root);
  assert.deepEqual(publicState().issuerKey, issuerBinding(fixture.issuerSecret));
  const firstVersion = initialVersion(fixture.original.root);
  assert.deepEqual(publicState().registryVersion, firstVersion);

  const schoolRequest = verifier.open('school');
  const schoolInput = residencyInput('school', schoolRequest, fixture.school, fixture.schoolSecret, fixture.original.path(0));
  await assert.rejects(async () => prove({ ...schoolInput, policy: label('unapproved-policy') }), /Unknown service policy/);
  await assert.rejects(async () => prove({ ...schoolInput, opening: newSecret() }), /Credential is not active/);
  await assert.rejects(async () => prove({ ...schoolInput, holderSecret: newSecret() }), /Credential is not active/);
  assert(!verifier.confirm(schoolRequest, snapshot()));
  context = (await prove(schoolInput)).context;
  assert.deepEqual(publicState().lastReceipt, residencyReceipt(schoolRequest, schoolInput.policy, firstVersion));
  assert(residencyPreimage(context.callProofDataTrace).byteLength > 0);
  assert(verifier.confirm(schoolRequest, snapshot()));
  await assert.rejects(async () => prove(schoolInput), /Request already proved/);

  const libraryRequest = verifier.open('library');
  const libraryInput = residencyInput('library', libraryRequest, fixture.library, fixture.librarySecret, fixture.original.path(1));
  await assert.rejects(async () => prove({ ...schoolInput, policy: libraryInput.policy }), /Scope does not satisfy/);
  context = (await prove(libraryInput)).context;
  assert(residencyPreimage(context.callProofDataTrace).byteLength > 0);
  assert(verifier.confirm(libraryRequest, snapshot()));

  await assert.rejects(async () => contract.impureCircuits.publishRoot(at('publishRoot'), newSecret(), firstVersion,
    fixture.afterMove.root), /Not the issuer/);
  await assert.rejects(async () => contract.impureCircuits.publishRoot(at('publishRoot'), fixture.issuerSecret, firstVersion,
    fixture.original.root), /Root did not change/);
  context = (await contract.impureCircuits.publishRoot(at('publishRoot'), fixture.issuerSecret,
    firstVersion, fixture.afterMove.root)).context;
  const nextVersion = versionAfter(firstVersion, fixture.afterMove.root);
  assert.deepEqual(publicState().registryVersion, nextVersion);
  await assert.rejects(async () => contract.impureCircuits.publishRoot(at('publishRoot'), fixture.issuerSecret, firstVersion,
    fixture.original.root), /Registry version changed/);

  const nextSchoolRequest = verifier.open('school');
  await assert.rejects(async () => prove({ ...schoolInput, challenge: nextSchoolRequest }), /Credential is not active/);
  assert(!publicState().receipts.member(residencyReceipt(nextSchoolRequest, schoolInput.policy, nextVersion)));

  const nextLibraryRequest = verifier.open('library');
  const nextLibraryInput = { ...libraryInput, challenge: nextLibraryRequest };
  await assert.rejects(async () => prove(nextLibraryInput), /Credential is not active/);
  context = (await prove({ ...nextLibraryInput, membership: fixture.afterMove.path(0) })).context;
  assert(verifier.confirm(nextLibraryRequest, snapshot()));
});
