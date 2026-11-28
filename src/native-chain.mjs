import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { ContractState, LedgerParameters } from '@midnight-ntwrk/ledger-v9';
import { ContractState as RuntimeState } from '@midnight-ntwrk/compact-runtime';
import { hex, label, newSecret, residencyReceipt } from './protocol.ts';

export const indexer = 'https://indexer.preview.midnight.network/api/v4/graphql';
export const network = 'preview';
export const circuits = ['proveResidency', 'publishRoot'];
const artifacts = new URL('../contracts/managed/safe-address/', import.meta.url);
export const assert = (condition, message) => { if (!condition) throw new Error(message); };
export function digest(value) { return createHash('sha256').update(value).digest('hex'); }
export function bytes(value) {
  assert(typeof value === 'string' && /^[0-9a-f]{64}$/.test(value), 'Expected a lowercase 32-byte hex value.');
  return Uint8Array.from(Buffer.from(value, 'hex'));
}
function binary(value) {
  assert(typeof value === 'string' && /^(?:[0-9a-f]{2})+$/.test(value), 'Invalid indexer binary field.');
  return Buffer.from(value, 'hex');
}
export function policies(list) {
  assert(Array.isArray(list) && list.length >= 1 && list.length <= 2, 'Configure one or two service policies.');
  for (const item of list) for (const key of ['id', 'scope']) {
    assert(typeof item?.[key] === 'string' && /^[a-z0-9][a-z0-9:_-]{0,31}$/.test(item[key]), 'Policy and scope must be short public identifiers.');
  }
  assert(new Set(list.map(item => item.id)).size === list.length, 'Duplicate policy.');
  return list;
}
export function validatePin(pin) {
  assert(pin?.network === network, 'Wrong network.'); bytes(pin.address); bytes(pin.issuer); policies(pin.policies);
  for (const name of circuits) bytes(pin.verifierKeys?.[name]);
  return pin;
}
export const keyFile = (path) => readFile(new URL(path, artifacts));
export async function loadBuild() {
  try {
    const { Contract, ledger } = await import(new URL('contract/index.js', artifacts).href);
    const keys = Object.fromEntries(await Promise.all(circuits.map(async name => [name, await keyFile(`keys/${name}.verifier`)])));
    return { Contract, ledger, keys, verifierKeys: Object.fromEntries(circuits.map(name => [name, digest(keys[name])])) };
  } catch { throw new Error('Compiled Midnight contract or verifier keys missing or unreadable. Run npm run compile:compact.'); }
}
const headQuery = 'query($offset:BlockOffset){block(offset:$offset){height hash timestamp protocolVersion ledgerParameters}}';
const stateQuery = 'query($address:HexEncoded!,$offset:BlockOffset!){block(offset:$offset){hash} contract(address:$address,offset:$offset){state}}';
export const transactionQuery = `query($offset:TransactionOffset!){transactions(offset:$offset){__typename hash block{height hash timestamp}
  contractActions{__typename address ... on ContractCall{entryPoint state}} ... on RegularTransaction{identifiers transactionResult{status segments{id success}}}}}`;
export async function graph(query, variables = {}) {
  const payload = JSON.stringify({ query, variables });
  let data;
  if (process.platform === 'win32') {
    const result = await new Promise((resolve, reject) => {
      const client = execFile('curl.exe', ['-q', '--fail', '--silent', '--show-error', '--max-time', '25', '-H', 'Content-Type: application/json', '--data-binary', '@-', indexer],
        { windowsHide: true, timeout: 28000, maxBuffer: 16 * 1024 * 1024 }, (error, text) => error ? reject(new Error('Preview indexer unavailable.')) : resolve(text));
      client.stdin.on('error', () => {}); client.stdin.end(payload);
    });
    data = JSON.parse(result);
  } else {
    const response = await fetch(indexer, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' }, body: payload, signal: AbortSignal.timeout(25000) });
    assert(response.ok, 'Preview indexer unavailable.'); data = await response.json();
  }
  assert(!data.errors && data.data, 'Preview indexer rejected the query.'); return data.data;
}
export async function head(hash) {
  if (hash !== undefined) bytes(hash);
  const { block } = await graph(headQuery, { offset: hash ? { hash } : null }); bytes(block?.hash);
  assert(!hash || block.hash === hash, 'Indexer returned a different block.');
  assert(Number.isSafeInteger(block.height) && Number.isSafeInteger(block.timestamp), 'Invalid indexed block.');
  return { block, parameters: LedgerParameters.deserialize(binary(block.ledgerParameters)) };
}
export function decodeState(encoded, pin, build) {
  const state = ContractState.deserialize(binary(encoded));
  const authority = state.maintenanceAuthority;
  assert(authority.committee.length === 0 && authority.threshold === 1 && authority.counter === 0n, 'Unexpected contract maintenance authority.');
  assert(state.operations().length === circuits.length, 'Unexpected contract entry points.');
  for (const name of circuits) {
    const key = state.operation(name)?.verifierKey;
    assert(key && digest(key) === pin.verifierKeys[name] && build.verifierKeys[name] === pin.verifierKeys[name], 'Contract verifier key mismatch.');
  }
  const runtime = RuntimeState.deserialize(state.serialize());
  const ledger = build.ledger(runtime.data);
  assert(hex(ledger.issuerKey) === pin.issuer, 'Unexpected credential issuer.');
  for (const [index, suffix] of ['One', 'Two'].entries()) {
    const policy = pin.policies[index] ?? pin.policies[0];
    assert(hex(ledger[`policy${suffix}`]) === hex(label(policy.id)) && hex(ledger[`scope${suffix}`]) === hex(label(policy.scope)), 'Contract policy mismatch.');
  }
  return { state, runtime, ledger, version: hex(ledger.registryVersion), root: hex(ledger.activeRoot), lastReceipt: hex(ledger.lastReceipt), has: receipt => ledger.receipts.member(bytes(receipt)) };
}
export async function snapshot(pin, build, hash) {
  validatePin(pin); const tip = await head(hash);
  if (hash === undefined) {
    const lag = Date.now() - tip.block.timestamp;
    assert(lag >= -60000 && lag <= 300000, 'Preview indexer head is stale or the local clock is incorrect.');
  }
  const data = await graph(stateQuery, { address: pin.address, offset: { hash: tip.block.hash } });
  assert(data.block?.hash === tip.block.hash && data.contract?.state, 'No deployed contract at the pinned Preview block.');
  return { ...tip, ...decodeState(data.contract.state, pin, build) };
}
export function openRequest(pin, current, policy, now = Date.now()) {
  assert(pin.policies.some(item => item.id === policy), 'Unrecognized service policy.');
  const nonce = hex(newSecret()); const expires = now + 15 * 60_000;
  const challenge = digest(JSON.stringify(['safeaddr/request/v1', nonce, pin.network, pin.address, pin.issuer, policy, current.version, expires, current.block.height]));
  return { challenge, nonce, network, address: pin.address, issuer: pin.issuer, policy, version: current.version, opened: now, expires, afterHeight: current.block.height };
}
export function validateRequest(request, pin) {
  validatePin(pin); bytes(request.challenge); bytes(request.nonce); bytes(request.version);
  assert(request.network === network && request.address === pin.address && request.issuer === pin.issuer && pin.policies.some(item => item.id === request.policy), 'Request does not match the trusted deployment.');
  assert(Number.isSafeInteger(request.opened) && request.expires === request.opened + 900000 && Number.isSafeInteger(request.afterHeight) && request.afterHeight >= 0, 'Invalid request bounds.');
  assert(digest(JSON.stringify(['safeaddr/request/v1', request.nonce, network, pin.address, pin.issuer, request.policy, request.version, request.expires, request.afterHeight])) === request.challenge, 'Request binding mismatch.');
  return hex(residencyReceipt(bytes(request.challenge), label(request.policy), bytes(request.version)));
}
export function matchAction(request, pin, hash, rows, current, readState) {
  bytes(hash); const receipt = validateRequest(request, pin);
  if (Array.isArray(rows) && !rows.length) return null;
  assert(Array.isArray(rows) && rows.length === 1, 'Ambiguous transaction.');
  const [tx] = rows;
  assert(tx.hash === hash && tx.__typename === 'RegularTransaction' && tx.transactionResult?.status === 'SUCCESS' && !tx.transactionResult.segments?.some(segment => segment.success !== true), 'Midnight did not confirm this entire transaction.');
  assert(Array.isArray(tx.contractActions) && tx.contractActions.length === 1, 'Expected one contract action.');
  const [action] = tx.contractActions;
  assert(action.__typename === 'ContractCall' && action.address === pin.address && action.entryPoint === 'proveResidency', 'Wrong contract or entry point.');
  bytes(tx.block?.hash);
  assert(Number.isSafeInteger(tx.block.height) && tx.block.height > request.afterHeight && tx.block.height <= current.block.height && Number.isSafeInteger(tx.block.timestamp) && tx.block.timestamp >= request.opened && tx.block.timestamp < request.expires, 'Transaction outside the request window.');
  const changed = readState(action.state);
  assert(changed.version === request.version && changed.lastReceipt === receipt && changed.has(receipt), 'This action did not write this request receipt.');
  assert(current.version === request.version && current.has(receipt), 'Credential registry changed or receipt missing.');
  return { network, address: pin.address, issuer: pin.issuer, policy: request.policy, version: request.version, receipt, transactionHash: hash, blockHeight: tx.block.height, blockHash: tx.block.hash, checkedAtBlock: current.block.hash, indexer };
}
export async function verifyTransaction(request, pin, hash, build, checkedAtBlock) {
  bytes(hash); const { transactions } = await graph(transactionQuery, { offset: { hash } });
  assert(Array.isArray(transactions), 'Malformed indexer response.');
  if (!transactions.length) return null;
  const evidence = matchAction(request, pin, hash, transactions, await snapshot(pin, build, checkedAtBlock), raw => decodeState(raw, pin, build));
  const { block } = await graph('query($offset:BlockOffset!){block(offset:$offset){hash}}', { offset: { height: evidence.blockHeight } });
  assert(block?.hash === evidence.blockHash, 'Transaction block is not canonical.'); return evidence;
}
