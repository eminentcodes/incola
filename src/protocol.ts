import { CompactTypeBytes, CompactTypeVector, persistentCommit, persistentHash } from '@midnight-ntwrk/compact-runtime';

const bytes32 = new CompactTypeBytes(32);
const zero = new Uint8Array(32);
const encoder = new TextEncoder();

export type Bytes32 = Uint8Array;
export type Credential = { scope: string; holderKey: Bytes32; opening: Bytes32 };
export type Membership = { siblings: [Bytes32, Bytes32]; siblingsOnLeft: [boolean, boolean] };
export type ResidencyInput = {
  policy: Bytes32;
  challenge: Bytes32;
  scope: Bytes32;
  holderSecret: Bytes32;
  opening: Bytes32;
  membership: Membership;
};

export function label(value: string): Bytes32 {
  const encoded = encoder.encode(value);
  if (encoded.length > 32) throw new Error('Label exceeds 32 bytes');
  const padded = new Uint8Array(32);
  padded.set(encoded);
  return padded;
}

export function hex(value: Bytes32): string {
  if (value.length !== 32) throw new Error('Expected 32 bytes');
  return Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function same(left: Bytes32, right: Bytes32): boolean {
  return hex(left) === hex(right);
}

function hash(domain: string, ...values: Bytes32[]): Bytes32 {
  return persistentHash(new CompactTypeVector(values.length + 1, bytes32), [label(domain), ...values]);
}

export function newSecret(): Bytes32 {
  return globalThis.crypto.getRandomValues(new Uint8Array(32));
}

export const issuerBinding = (secret: Bytes32) => hash('safeaddr/issuer/v1', secret);
export const holderBinding = (secret: Bytes32) => hash('safeaddr/holder/v1', secret);
export const versionAfter = (previous: Bytes32, root: Bytes32) => hash('safeaddr/version/v1', previous, root);
export const initialVersion = (root: Bytes32) => versionAfter(zero, root);
export const residencyReceipt = (challenge: Bytes32, policy: Bytes32, version: Bytes32) =>
  hash('safeaddr/receipt/v1', challenge, policy, version);

export function credentialLeaf(scope: Bytes32, holderKey: Bytes32, opening: Bytes32): Bytes32 {
  return persistentCommit(new CompactTypeVector(3, bytes32), [label('safeaddr/leaf/v1'), scope, holderKey], opening);
}

export function issueCredential(scope: string, holderKey: Bytes32): Credential {
  hex(holderKey);
  return { scope, holderKey: Uint8Array.from(holderKey), opening: newSecret() };
}

export function leafOf(credential: Credential): Bytes32 {
  return credentialLeaf(label(credential.scope), credential.holderKey, credential.opening);
}

function parentOf(left: Bytes32, right: Bytes32): Bytes32 {
  return hash('safeaddr/node/v1', left, right);
}

export function rootFromPath(leaf: Bytes32, path: Membership): Bytes32 {
  return path.siblings.reduce((child, sibling, level) =>
    path.siblingsOnLeft[level] ? parentOf(sibling, child) : parentOf(child, sibling), leaf);
}

export function credentialTree(leaves: readonly Bytes32[]) {
  if (leaves.length > 4) throw new Error('Registry supports four active credentials');
  const empty = hash('safeaddr/empty/v1');
  const layer = Array.from({ length: 4 }, (_, index) => leaves[index]?.slice() ?? empty);
  const branches = [parentOf(layer[0], layer[1]), parentOf(layer[2], layer[3])];
  const root = parentOf(branches[0], branches[1]);
  const path = (index: number): Membership => {
    if (!Number.isInteger(index) || index < 0 || index >= leaves.length) throw new Error('No active credential at slot');
    const branchIndex = Math.floor(index / 2);
    return {
      siblings: [layer[index ^ 1].slice(), branches[branchIndex ^ 1].slice()],
      siblingsOnLeft: [index % 2 === 1, branchIndex === 1],
    };
  };
  return { root, path };
}

