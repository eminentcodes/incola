import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { bytes, loadBuild, network, snapshot, validatePin, assert } from '../src/native-chain.mjs';
import { hex, issuerBinding } from '../src/protocol.ts';
import { auditRegistry, changeRegistry, createHolder, createIssuer, credential, local, pinPath, readJSON, readPin, save } from '../src/native-files.mjs';
import { acceptEnrollment, issuerSource, openEnrollment } from '../src/enrollment.mjs';

const [op, ...args] = process.argv.slice(2);
try {
  if (op === 'holder' && !args.length) {
    const key = createHolder(); await save(local('holder.json'), key);
    console.log(`Send this public holder commitment to your issuer: ${key.holder}`);
  } else if (op === 'issuer' && [3, 5].includes(args.length)) {
    const list = [{ id: args[1], scope: args[2] }]; if (args.length === 5) list.push({ id: args[3], scope: args[4] });
    const issuer = createIssuer(list, await readFile(resolve(args[0]), 'utf8')); await save(local('issuer.json'), issuer);
    console.log(`Issuer commitment: ${hex(issuerBinding(bytes(issuer.secret)))}\nPinned record-source fingerprint: ${issuerSource(issuer).fingerprint}`);
  } else if (op === 'challenge' && args.length === 3) {
    const request = await changeRegistry(issuer => openEnrollment(issuer, args[0], args[1]));
    await save(resolve(args[2]), request); console.log('Deliver this request privately to the pinned record source. No credential issued.');
  } else if (op === 'enroll' && args.length === 1) {
    const approval = await readJSON(resolve(args[0])); await changeRegistry(issuer => acceptEnrollment(issuer, approval));
    console.log('Source signature verified. Enrollment staged locally, not published on Midnight.');
  } else if (op === 'audit' && args.length === 0) {
    console.log(JSON.stringify(auditRegistry(await readJSON(local('issuer.json'))), null, 2));
  } else if (op === 'revoke' && args.length === 2) {
    await changeRegistry(issuer => { const index = issuer.entries.findIndex(item => item.holder === args[0] && item.scope === args[1]);
      assert(index >= 0, 'No matching enrollment.'); issuer.entries.splice(index, 1); }); console.log('Revocation staged. Publish the registry; reissue paths to remaining holders.');
  } else if (op === 'pin' && args.length === 1) {
    bytes(args[0]); const issuer = await readJSON(local('issuer.json')); const build = await loadBuild();
    const pin = validatePin({ network, address: args[0], issuer: hex(issuerBinding(bytes(issuer.secret))), policies: issuer.policies, verifierKeys: build.verifierKeys });
    await snapshot(pin, build); await save(pinPath, pin); console.log('Deployment matched on Preview. Distribute deployment.json over a trusted channel.');
  } else if (op === 'issue' && args.length === 3) {
    const pin = await readPin(); const value = credential(await readJSON(local('issuer.json')), args[0], args[1], pin);
    const current = await snapshot(pin, await loadBuild()); assert(value.root === current.root, 'Publish this root first.');
    await save(resolve(args[2]), value); console.log('Private credential exported. Deliver only to its holder.');
  } else throw new Error('Usage: registry holder | issuer SOURCE_PUBLIC_PEM POLICY SCOPE [POLICY SCOPE] | challenge HOLDER SCOPE NEW_FILE | enroll SIGNED_APPROVAL_FILE | audit | revoke HOLDER SCOPE | pin ADDRESS | issue HOLDER SCOPE NEW_FILE');
} catch (error) { console.error(error.code === 'EEXIST' ? 'File or registry lock already exists; nothing overwritten.' : error.message); process.exitCode = 1; }
