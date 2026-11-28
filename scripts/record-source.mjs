import { createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { signEnrollment, sourceIdentity } from '../src/enrollment.mjs';
import { local, readJSON, save, saveText } from '../src/native-files.mjs';

const [operation, ...args] = process.argv.slice(2);
const keyPath = process.env.SAFEADDRESS_SOURCE_KEY || local('record-source.pk8.pem');
const loadKey = async () => createPrivateKey(await readFile(keyPath));
try {
  if (operation === 'keygen' && !args.length) {
    const { privateKey } = generateKeyPairSync('ed25519');
    await saveText(keyPath, privateKey.export({ format: 'pem', type: 'pkcs8' }));
    console.log('Record-source key created in the source profile. Do not send it to the issuer.');
  } else if (operation === 'public' && args.length === 1) {
    const source = sourceIdentity(createPublicKey(await loadKey()).export({ format: 'pem', type: 'spki' }));
    await saveText(resolve(args[0]), source.pem); console.log(`Verify this source fingerprint with the issuer over an independent channel: ${source.fingerprint}`);
  } else if (operation === 'approve' && args.length === 5) {
    const [input, issuer, holder, scope, output] = args;
    const approval = signEnrollment(await readJSON(resolve(input)), await loadKey(), { issuer, holder, scope });
    await save(resolve(output), approval); console.log('Residency statement signed. Return it privately to the issuer before expiry.');
  } else throw new Error('Usage: source keygen | public NEW_PEM_FILE | approve REQUEST_FILE VERIFIED_ISSUER VERIFIED_HOLDER VERIFIED_SCOPE NEW_APPROVAL_FILE');
} catch (error) { console.error(error.code === 'EEXIST' ? 'Output already exists; nothing overwritten.' : error.message); process.exitCode = 1; }
