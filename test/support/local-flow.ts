import {
  credentialLeaf, hex, holderBinding, initialVersion, issuerBinding, label, newSecret, residencyReceipt,
  rootFromPath, same, servicePolicies, versionAfter,
} from './protocol.ts';
import type { Bytes32, ResidencyInput, Service } from './protocol.ts';

type Snapshot = { version: Bytes32; hasReceipt: (receipt: Bytes32) => boolean };
type Session = { policy: Bytes32; expiresAt: number };

export function createVerifier(now: () => number = Date.now, durationMs = 120_000) {
  const sessions = new Map<string, Session>();

  return {
    open(service: Service): Bytes32 {
      const timestamp = now();
      for (const [key, session] of sessions) {
        if (session.expiresAt <= timestamp) sessions.delete(key);
      }
      const challenge = newSecret();
      sessions.set(hex(challenge), { policy: label(servicePolicies[service].id), expiresAt: timestamp + durationMs });
      return challenge;
    },
    confirm(challenge: Bytes32, state: Snapshot): boolean {
      const key = hex(challenge);
      const session = sessions.get(key);
      if (!session) return false;
      if (now() >= session.expiresAt) {
        sessions.delete(key);
        return false;
      }
      if (!state.hasReceipt(residencyReceipt(challenge, session.policy, state.version))) return false;
      sessions.delete(key);
      return true;
    },
  };
}

export function createLocalContractModel(issuerSecret: Bytes32, initialRoot: Bytes32) {
  const issuerKey = issuerBinding(issuerSecret);
  let root = initialRoot.slice();
  let version = initialVersion(root);
  const receipts = new Set<string>();

  return {
    snapshot(): Snapshot {
      const observedReceipts = new Set(receipts);
      return { version: version.slice(), hasReceipt: (receipt) => observedReceipts.has(hex(receipt)) };
    },
    publishRoot(secret: Bytes32, expectedVersion: Bytes32, nextRoot: Bytes32) {
      if (!same(issuerBinding(secret), issuerKey)) throw new Error('Not the issuer');
      if (!same(expectedVersion, version)) throw new Error('Registry version changed');
      if (same(root, nextRoot)) throw new Error('Root did not change');
      root = nextRoot.slice();
      version = versionAfter(version, root);
    },
    proveResidency(input: ResidencyInput): Bytes32 {
      const policy = Object.values(servicePolicies).find((entry) => same(label(entry.id), input.policy));
      if (!policy) throw new Error('Unknown service policy');
      if (!same(label(policy.scope), input.scope)) throw new Error('Scope does not satisfy policy');
      const leaf = credentialLeaf(input.scope, holderBinding(input.holderSecret), input.opening);
      if (!same(rootFromPath(leaf, input.membership), root)) throw new Error('Credential is not active');
      const receipt = residencyReceipt(input.challenge, input.policy, version);
      const key = hex(receipt);
      if (receipts.has(key)) throw new Error('Request already proved');
      receipts.add(key);
      return receipt;
    },
  };
}
