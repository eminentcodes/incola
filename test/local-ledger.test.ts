import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ContractState, LedgerState } from '@midnight-ntwrk/ledger-v9';
import { applyVerifiedLocal, deployLocal, localNetwork } from '../src/local-ledger.ts';
import { localResidencyProvider } from '../src/local-prover.ts';

test('the ledger verifies and applies a deployment without a network, wallet or fake proof', async () => {
  const initial = new ContractState();
  const { address, state } = await deployLocal(initial, new Date());
  assert.deepEqual(state.index(address)?.serialize(), initial.serialize());
  assert.equal(LedgerState.blank(localNetwork).index(address), undefined);
});

test('a prover cannot look up or prove an unregistered circuit', async () => {
  const keys = { ir: new Uint8Array(), verifierKey: new Uint8Array(), proverKey: new Uint8Array() };
  const provider = localResidencyProvider(keys, () => { throw new Error('unexpected transport'); });
  assert.equal(await provider.lookupKey('proveResidency'), keys);
  await assert.rejects(provider.lookupKey('other'), /Unknown local proving key/);
  await assert.rejects(provider.check(new Uint8Array(), 'other'), /Unknown local proving key/);
  await assert.rejects(provider.prove(new Uint8Array(), 'other'), /Unknown local proving key/);
});

test('the ledger rejects a finalized transaction on the wrong network or after expiry', async () => {
  const now = new Date();
  const { transaction } = await deployLocal(new ContractState(), now);
  assert.throws(() => applyVerifiedLocal(LedgerState.blank('other'), transaction, now), /network ID/i);
  const reference = LedgerState.blank(localNetwork);
  assert.throws(() => applyVerifiedLocal(reference, transaction, new Date(now.getTime() + 900_000)), /TTL has expired/i);
});
