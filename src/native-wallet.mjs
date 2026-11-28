import { createCircuitContext, createConstructorContext } from '@midnight-ntwrk/compact-runtime';
import { ContractCall, ContractDeploy, ContractMaintenanceAuthority, ContractOperation, ContractState, Intent, PrePartitionContractCall, PreTranscript, QueryContext, Transaction, communicationCommitmentRandomness } from '@midnight-ntwrk/ledger-v9';
import { MidnightBech32m, ShieldedCoinPublicKey } from '@midnight-ntwrk/wallet-sdk-address-format';
import { credentialLeaf, hex, holderBinding, issuerBinding, label, rootFromPath } from './protocol.ts';
import { localResidencyProvider } from './local-prover.ts';
import { assert, bytes, circuits, digest, head, keyFile, loadBuild, network, policies, snapshot, validateRequest } from './native-chain.mjs';
import { local, readJSON, readPin, registryTree } from './native-files.mjs';

export function holderInputs(request, pin, current, holder, pass) {
  const receipt = validateRequest(request, pin);
  assert(Date.now() < request.expires && !current.has(receipt) && current.version === request.version, 'Request expired, already proved, or stale.');
  const policy = pin.policies.find(item => item.id === request.policy);
  const secret = bytes(holder.secret); const commitment = holderBinding(secret);
  assert(pass.network === network && pass.address === pin.address && pass.issuer === pin.issuer && pass.scope === policy.scope && pass.holder === hex(commitment), 'Credential does not match this holder, deployment or policy.');
  assert(Array.isArray(pass.siblings) && pass.siblings.length === 2 && Array.isArray(pass.siblingsOnLeft) && pass.siblingsOnLeft.length === 2 && pass.siblingsOnLeft.every(side => typeof side === 'boolean'), 'Invalid private membership path.');
  const path = { siblings: pass.siblings.map(bytes), siblingsOnLeft: pass.siblingsOnLeft };
  const opening = bytes(pass.opening); const scope = label(pass.scope);
  assert(pass.root === current.root && hex(rootFromPath(credentialLeaf(scope, commitment, opening), path)) === current.root, 'Credential revoked or membership path needs refreshing.');
  return [label(policy.id), bytes(request.challenge), scope, secret, opening, path.siblings, path.siblingsOnLeft];
}
export function laceCoin(encoded) { return ShieldedCoinPublicKey.codec.decode(network, MidnightBech32m.parse(encoded)).toHexString(); }
export function describe(transaction) {
  const actions = [...transaction.intents.values()].flatMap(intent => intent.actions);
  assert(actions.length === 1, 'Expected exactly one application action.');
  const [action] = actions;
  if (action instanceof ContractDeploy) return { operation: 'deploy', address: action.address };
  assert(action instanceof ContractCall && circuits.includes(action.entryPoint), 'Unexpected application action.');
  return { operation: action.entryPoint, address: action.address, proofDigest: digest(action.proof.serialize()), commitment: String(action.communicationCommitment) };
}
export function inspectBalanced(encoded, expected) {
  assert(typeof encoded === 'string' && /^(?:[0-9a-fA-F]{2})+$/.test(encoded), 'Invalid Lace transaction.');
  const tx = Transaction.deserialize('signature', 'proof', 'binding', Buffer.from(encoded, 'hex'));
  assert(JSON.stringify(describe(tx)) === JSON.stringify(expected), 'Balanced transaction changed the application action.');
  return { hash: tx.transactionHash(), identifiers: tx.identifiers() };
}
export async function composeCall({ contract, operation, address, current, coin, args, chain, ttl }) {
  const context = createCircuitContext({ circuitId: operation, contractAddress: address, coinPublicKeyOrZswapState: coin, contractState: current.runtime,
    privateState: {}, parentBlockHash: current.block.hash, time: Math.floor(Date.now() / 1000) });
  const call = await contract.impureCircuits[operation](context, ...args);
  const trace = call.context.callProofDataTrace;
  assert(trace.length === 1 && trace[0].contractAddress === address && trace[0].circuitId === operation, 'Unexpected compiled circuit trace.');
  const [entry] = trace; const query = new QueryContext(current.state.data, address); query.block = entry.initialQueryContext.block;
  const prototype = new PrePartitionContractCall(address, operation, current.state.operation(operation), new PreTranscript(query, entry.publicTranscript),
    entry.privateTranscriptOutputs, entry.input, entry.output, communicationCommitmentRandomness(), operation);
  return Transaction.fromParts(chain).addCalls({ tag: 'first' }, [prototype], current.parameters, ttl);
}
export async function deploymentState(build, contract, coin, issuer) {
  const list = policies(issuer.policies); const second = list[1] ?? list[0]; const tree = registryTree(issuer);
  const initial = await contract.initialState(createConstructorContext({}, coin), issuerBinding(bytes(issuer.secret)), tree.root,
    label(list[0].id), label(list[0].scope), label(second.id), label(second.scope));
  const state = ContractState.deserialize(initial.currentContractState.serialize());
  state.maintenanceAuthority = new ContractMaintenanceAuthority([], 1);
  for (const name of circuits) { const op = state.operation(name) ?? new ContractOperation(); op.verifierKey = build.keys[name]; state.setOperation(name, op); }
  return { state, root: hex(tree.root) };
}
export async function prepare(operation, encodedKey, request) {
  const coin = laceCoin(encodedKey); const build = await loadBuild(); const contract = new build.Contract({});
  const ttl = new Date(Math.min(Date.now() + 10 * 60000, request?.expires ?? Infinity));
  let tx, parameters, provider, publicRoot;
  if (operation === 'deploy') {
    const initial = await deploymentState(build, contract, coin, await readJSON(local('issuer.json'))); publicRoot = initial.root;
    const deployment = new ContractDeploy(initial.state); ({ parameters } = await head());
    tx = Transaction.fromParts(network, undefined, undefined, Intent.new(ttl).addDeploy(deployment));
    const unexpected = async () => { throw new Error('Unexpected proving operation during deployment.'); };
    provider = { prove: unexpected, check: unexpected, lookupKey: unexpected };
  } else {
    assert(circuits.includes(operation), 'Unknown circuit.'); const pin = await readPin();
    const current = await snapshot(pin, build); ({ parameters } = current);
    let args;
    if (operation === 'publishRoot') {
      const issuer = await readJSON(local('issuer.json'));
      assert(hex(issuerBinding(bytes(issuer.secret))) === pin.issuer, 'Issuer mismatch.');
      const root = registryTree(issuer).root; publicRoot = hex(root); assert(publicRoot !== current.root, 'Registry already has this root.');
      args = [bytes(issuer.secret), bytes(current.version), root];
    } else {
      args = holderInputs(request, pin, current, await readJSON(local('holder.json')),
        await readJSON(process.env.SAFEADDRESS_CREDENTIAL || local('credential.json')));
    }
    tx = await composeCall({ contract, operation, address: pin.address, current, coin, args, chain: network, ttl });
    provider = localResidencyProvider({ verifierKey: build.keys[operation], proverKey: await keyFile(`keys/${operation}.prover`), ir: await keyFile(`zkir/${operation}.bzkir`) }, fetch, operation);
  }
  const proven = await tx.prove(provider, parameters.transactionCostModel.runtimeCostModel);
  assert(ttl.getTime() > Date.now(), 'Transaction expired during proving. Start a fresh request.');
  return { tx: Buffer.from(proven.serialize()).toString('hex'), expected: describe(proven), expires: ttl.getTime(), publicRoot };
}
