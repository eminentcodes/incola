import assert from 'node:assert/strict';
import { sampleCoinPublicKey } from '@midnight-ntwrk/ledger-v9';
import { acceptEnrollment, attestedOpening } from '../src/enrollment.mjs';
import { bytes, decodeState, keyFile, loadBuild } from '../src/native-chain.mjs';
import { registryTree } from '../src/native-files.mjs';
import { composeCall, deploymentState, describe, inspectBalanced } from '../src/native-wallet.mjs';
import { applyVerifiedLocal, deployLocal, localNetwork } from '../src/local-ledger.ts';
import { localResidencyProvider } from '../src/local-prover.ts';
import { hex, label, newSecret, residencyReceipt, versionAfter } from '../src/protocol.ts';
import { signedEnrollment } from '../test/support/signed-enrollment.mjs';

let phase = 'load compiled contract and keys';
try {
  const build = await loadBuild(); const contract = new build.Contract({}); const coin = sampleCoinPublicKey();
  const { issuer, holder, scope, policy, approval, expected } = signedEnrollment();
  phase = 'deploy empty issuer registry';
  const initial = await deploymentState(build, contract, coin, issuer); const deployed = await deployLocal(initial.state, new Date());
  const { address } = deployed; let state = deployed.state;
  const pin = { address, issuer: expected.issuer, policies: issuer.policies, verifierKeys: build.verifierKeys };
  const hashes = { deploy: deployed.transaction.transactionHash() };
  const current = () => ({ ...decodeState(Buffer.from(state.index(address).serialize()).toString('hex'), pin, build),
    parameters: state.parameters, block: { hash: '0'.repeat(64) } });
  const compose = (operation, args) => composeCall({ contract, operation, args, address, current: current(), coin,
    chain: localNetwork, ttl: new Date(Date.now() + 600000) });
  async function execute(operation, args) {
    const transaction = await compose(operation, args);
    const prover = localResidencyProvider({ verifierKey: build.keys[operation], proverKey: await keyFile(`keys/${operation}.prover`), ir: await keyFile(`zkir/${operation}.bzkir`) }, fetch, operation);
    const unbound = await transaction.prove(prover, state.parameters.transactionCostModel.runtimeCostModel);
    const expectedAction = describe(unbound); const bound = unbound.bind();
    const { hash } = inspectBalanced(Buffer.from(bound.serialize()).toString('hex'), expectedAction);
    state = applyVerifiedLocal(state, bound, new Date()); return hash;
  }
  async function publish() {
    const before = current(); const nextRoot = registryTree(issuer).root;
    const hash = await execute('publishRoot', [bytes(issuer.secret), bytes(before.version), nextRoot]);
    assert.equal(current().root, hex(nextRoot)); assert.equal(current().version, hex(versionAfter(bytes(before.version), nextRoot))); return hash;
  }
  phase = 'verify source and prove the registry update';
  assert.equal(current().root, initial.root); acceptEnrollment(issuer, approval);
  hashes.enroll = await publish(); const active = current(); const tree = registryTree(issuer); const path = tree.path(0);
  const opening = attestedOpening(issuer, issuer.entries[0]); const challenge = newSecret();
  const args = nonce => [label(policy), nonce, label(scope), bytes(holder.secret), opening, path.siblings, path.siblingsOnLeft];
  const receipt = hex(residencyReceipt(challenge, label(policy), bytes(active.version)));
  phase = 'prove and verify residency'; assert(!active.has(receipt));
  hashes.residency = await execute('proveResidency', args(challenge)); assert(current().has(receipt)); assert.equal(current().lastReceipt, receipt);
  await assert.rejects(() => compose('proveResidency', args(challenge)), /Request already proved/);
  phase = 'prove revocation and reject the retired membership';
  issuer.entries.splice(0, 1); hashes.revoke = await publish();
  assert.equal(current().root, initial.root); assert.notEqual(current().version, active.version); assert(current().has(receipt));
  await assert.rejects(() => compose('proveResidency', args(newSecret())), /Credential is not active/);
  console.log(JSON.stringify({ network: localNetwork, verification: 'local-ledger-only', syntheticEnrollment: true, feeBalancing: false,
    contract: address, transactionHashes: hashes, receipt, replayRejected: true, revokedMembershipRejected: true }, null, 2));
} catch (error) {
  const reason = phase === 'load compiled contract and keys' ? 'Run npm run compile:compact with Compact 0.36.1.' :
    error.message === 'fetch failed' ? 'Check the loopback proof server on port 6300.' : 'The local ledger proof gate did not pass.';
  console.error(`Stopped at ${phase}. ${reason} No Preview transaction was submitted.`); process.exitCode = 1;
}
