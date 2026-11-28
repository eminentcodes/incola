import { generateKeyPairSync } from 'node:crypto';
import { createIssuanceDesk, signApproval } from './issuer-approval.ts';
import { servicePolicies } from './protocol.ts';
import type { Bytes32, Credential, Service } from './protocol.ts';

type Enrollment = {
  readonly status: 'verified' | 'pending' | 'withdrawn';
  readonly city: string;
  readonly district: string;
  readonly holderKeys: Readonly<Record<Service, Bytes32>>;
};

export function createDemoIssuer(enrollments: ReadonlyMap<string, Enrollment>) {
  const source = generateKeyPairSync('ed25519');
  const desk = createIssuanceDesk(source.publicKey);
  return {
    issue(enrollmentId: string, service: Service): Credential {
      const record = enrollments.get(enrollmentId);
      if (record?.status !== 'verified') throw new Error('No verified enrollment');
      const scope = servicePolicies[service].scope;
      if (scope !== `city:${record.city}` && scope !== `district:${record.district}`) {
        throw new Error('Enrollment does not cover the requested area');
      }
      const request = desk.open(service, record.holderKeys[service]);
      return desk.redeem(request.challenge, signApproval(request, source.privateKey));
    },
  };
}
