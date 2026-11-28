import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const checkOnly = process.argv[2] === '--check';
if (process.argv.length !== (checkOnly ? 3 : 2)) throw new Error('Usage: compile-compact.mjs [--check]');
const output = `contracts/managed/${checkOnly ? 'safe-address-check' : 'safe-address'}`;
const standalone = process.env.COMPACTC;
const distro = process.env.SAFEADDRESS_WSL_DISTRO;
const windows = process.platform === 'win32';
if (windows && !distro) {
  throw new Error('Set SAFEADDRESS_WSL_DISTRO to an installed distro, or run in Linux/macOS. Windows compact.exe is unrelated.');
}

const binary = standalone || 'compact';
const executable = windows ? 'wsl.exe' : binary;
const prefix = windows ? ['--distribution', distro, '--cd', project, '--exec', binary] : [];
if (!standalone) prefix.push('compile');
const version = spawnSync(executable, [...prefix, '--version'], { cwd: project, encoding: 'utf8' });
if (version.error) throw version.error;
const versionText = `${version.stdout ?? ''} ${version.stderr ?? ''}`.trim();
if (version.status !== 0 || !/\b0\.36\.1\b/.test(versionText)) {
  throw new Error(`Expected Compact 0.36.1; compiler reported: ${versionText || 'no version'}`);
}

const args = [...prefix, ...(checkOnly ? ['--skip-zk'] : []), 'contracts/safe-address.compact', output];
const compiler = spawnSync(executable, args, { cwd: project, stdio: 'inherit' });
if (compiler.error) throw compiler.error;
if (compiler.status !== 0) process.exit(compiler.status ?? 1);

if (checkOnly) {
  console.log('Testing compiled circuits without proving keys. No proof or transaction is created.');
  const tests = spawnSync(process.execPath, ['--test', 'test/compact.test.mjs'], {
    cwd: project, stdio: 'inherit', env: { ...process.env, SAFEADDRESS_COMPACT_CHECK: '1' },
  });
  if (tests.error) throw tests.error;
  process.exitCode = tests.status ?? 1;
}
