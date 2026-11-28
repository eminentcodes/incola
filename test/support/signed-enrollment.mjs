import { generateKeyPairSync } from 'node:crypto';
import { createHolder, createIssuer } from '../../src/native-files.mjs';
import { openEnrollment, signEnrollment } from '../../src/enrollment.mjs';

export function signedEnrollment(now = Date.now()) {
  const source = generateKeyPairSync('ed25519'); const scope = 'service-area'; const policy = 'regional-service';
  const issuer = createIssuer([{ id: policy, scope }], source.publicKey.export({ type: 'spki', format: 'pem' }));
  const holder = createHolder(); const request = openEnrollment(issuer, holder.holder, scope, now);
  const expected = { issuer: request.issuer, holder: holder.holder, scope };
  const approval = signEnrollment(request, source.privateKey, expected, now);
  return { source, issuer, holder, request, expected, approval, scope, policy };
}
