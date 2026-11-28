import { createDemoIssuer } from './demo-issuer.ts';
import { credentialTree, holderBinding, leafOf, newSecret } from './protocol.ts';

export function createFixture() {
  const issuerSecret = newSecret();
  const schoolSecret = newSecret();
  const librarySecret = newSecret();
  const issuer = createDemoIssuer(new Map([['demo-resident', {
    status: 'verified', city: 'river', district: 'river-north',
    holderKeys: { school: holderBinding(schoolSecret), library: holderBinding(librarySecret) },
  }]]));
  const school = issuer.issue('demo-resident', 'school');
  const library = issuer.issue('demo-resident', 'library');
  const original = credentialTree([leafOf(school), leafOf(library)]);
  const afterMove = credentialTree([leafOf(library)]);
  return { issuerSecret, schoolSecret, librarySecret, school, library, original, afterMove };
}
