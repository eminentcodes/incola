import { label } from '../../src/protocol.ts';
import type { Bytes32, Credential, Membership, ResidencyInput } from '../../src/protocol.ts';
export * from '../../src/protocol.ts';
export const servicePolicies = {
  school: { id: 'school-residency', scope: 'district:river-north' },
  library: { id: 'library-residency', scope: 'city:river' },
} as const;
export type Service = keyof typeof servicePolicies;
export function residencyInput(service: Service, challenge: Bytes32, credential: Credential, holderSecret: Bytes32, membership: Membership): ResidencyInput {
  return { policy: label(servicePolicies[service].id), challenge, scope: label(credential.scope), holderSecret, opening: credential.opening, membership };
}
