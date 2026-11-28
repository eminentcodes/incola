import { startWallet } from '../../scripts/native-wallet.mjs';

const { server, origin } = await startWallet(0, true);
process.once('disconnect', () => { server.close(); server.closeAllConnections(); });
process.send(origin);
