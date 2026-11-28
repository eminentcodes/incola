import { fork } from 'node:child_process';

const children = ['native-app.mjs', 'native-wallet.mjs'].map(file => fork(new URL(file, import.meta.url), [], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] }));
let closing = false;
function stop(code) {
  if (closing) return; closing = true; process.exitCode = code;
  for (const child of children) if (child.exitCode === null && !child.killed) child.kill();
}
for (const child of children) { child.once('exit', code => stop(code ?? 1)); child.once('error', () => stop(1)); }
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop(0));
