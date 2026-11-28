import { graph, head, loadBuild, transactionQuery, verifyTransaction } from '../src/native-chain.mjs';
import { readJSON, readPin } from '../src/native-files.mjs';

try {
  if (process.argv[2] === '--head') {
    const { block } = await head(); console.log(JSON.stringify({ network: 'preview', height: block.height, hash: block.hash, timestamp: block.timestamp, protocolVersion: block.protocolVersion, meaning: 'Indexer connectivity only; not an application transaction.' }, null, 2));
  } else if (process.argv[2] === '--transaction' && /^[0-9a-f]{64}$/.test(process.argv[3] || '')) {
    const { transactions } = await graph(transactionQuery, { offset: { hash: process.argv[3] } });
    if (!transactions.length) throw new Error('Transaction not indexed.');
    for (const tx of transactions) console.log(JSON.stringify({ hash: tx.hash, block: tx.block, result: tx.transactionResult, actions: tx.contractActions.map(({ __typename, address, entryPoint }) => ({ type: __typename, address, entryPoint })) }, null, 2));
  } else {
    if (!process.argv[2]) throw new Error('Usage: evidence PATH_TO_RECEIPT | --head | --transaction HASH');
    const { request, evidence } = await readJSON(process.argv[2]); const result = await verifyTransaction(request, await readPin(), evidence.transactionHash, await loadBuild(), evidence.checkedAtBlock);
    if (!result || ['receipt','blockHash','blockHeight','address','network','issuer','version','policy'].some(key => result[key] !== evidence[key])) throw new Error('Export does not match the indexed action.');
    console.log(JSON.stringify(result, null, 2));
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
