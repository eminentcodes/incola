import { sign, verify } from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import { hex, issueCredential, newSecret, servicePolicies } from './protocol.ts';
import type { Bytes32, Service } from './protocol.ts';

export type ApprovalRequest = Readonly<{ challenge: string; service: Service; holder: string }>;

function message(request: ApprovalRequest) {
  if (!Object.hasOwn(servicePolicies, request.service) || !/^[a-f0-9]{64}$/.test(request.challenge) ||
    !/^[a-f0-9]{64}$/.test(request.holder)) throw new Error('Invalid approval request');
  const policy = servicePolicies[request.service];
  return Buffer.from(JSON.stringify(['safeaddr/issuance/v1', request.challenge, policy.id, policy.scope, request.holder]));
}

export function signApproval(request: ApprovalRequest, sourcePrivateKey: KeyObject) {
  if (sourcePrivateKey.type !== 'private' || sourcePrivateKey.asymmetricKeyType !== 'ed25519') throw new Error('Expected an Ed25519 signing key');
  return sign(null, message(request), sourcePrivateKey);
}

export function createIssuanceDesk(trustedSource: KeyObject, now = Date.now) {
  if (trustedSource.type !== 'public' || trustedSource.asymmetricKeyType !== 'ed25519') throw new Error('Expected a pinned Ed25519 public key');
  const pending = new Map<string, { request: ApprovalRequest; expires: number }>();
  return {
    open(service: Service, holderKey: Bytes32): ApprovalRequest {
      const timestamp = now();
      for (const [key, entry] of pending) if (entry.expires <= timestamp) pending.delete(key);
      const request = Object.freeze({ challenge: hex(newSecret()), service, holder: hex(holderKey) });
      pending.set(request.challenge, { request, expires: timestamp + 120_000 });
      return request;
    },
    redeem(challenge: string, signature: Uint8Array) {
      const entry = pending.get(challenge);
      if (!entry || now() >= entry.expires) {
        pending.delete(challenge);
        throw new Error('Unknown, used or expired approval request');
      }
      if (signature.length !== 64 || !verify(null, message(entry.request), trustedSource, signature)) {
        throw new Error('Invalid source signature');
      }
      pending.delete(challenge);
      return issueCredential(servicePolicies[entry.request.service].scope, Buffer.from(entry.request.holder, 'hex'));
    },
  };
}
