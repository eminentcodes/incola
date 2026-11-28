import {
  ContractDeploy, Intent, LedgerState, Transaction, TransactionContext, WellFormedStrictness,
} from '@midnight-ntwrk/ledger-v9';
import type { ContractState, FinalizedTransaction, ProvingProvider } from '@midnight-ntwrk/ledger-v9';

export const localNetwork = 'undeployed';

export function applyVerifiedLocal(state: LedgerState, transaction: FinalizedTransaction, now: Date) {
  const strictness = new WellFormedStrictness();
  strictness.enforceBalancing = false;
  strictness.verifyContractProofs = true;
  strictness.verifyNativeProofs = true;
  strictness.verifySignatures = true;
  strictness.enforceLimits = true;
  const verified = transaction.wellFormed(state, strictness, now);
  const seconds = BigInt(Math.floor(now.getTime() / 1000));
  const context = new TransactionContext(state, { secondsSinceEpoch: seconds, secondsSinceEpochErr: 0,
    parentBlockHash: '0'.repeat(64), lastBlockTime: seconds });
  const [next, result] = state.apply(verified, context);
  if (result.type !== 'success') throw new Error('Local ledger did not accept the entire transaction');
  return next;
}

export async function deployLocal(initialState: ContractState, now: Date) {
  const reference = LedgerState.blank(localNetwork);
  const deployment = new ContractDeploy(initialState);
  const intent = Intent.new(new Date(now.getTime() + 600_000)).addDeploy(deployment);
  const transaction = Transaction.fromParts(localNetwork, undefined, undefined, intent);
  const noCircuit = async (): Promise<never> => { throw new Error('Unexpected proof request during deployment'); };
  const provider: ProvingProvider = { prove: noCircuit, check: noCircuit, lookupKey: noCircuit };
  const finalized = (await transaction.prove(provider, reference.parameters.transactionCostModel.runtimeCostModel)).bind();
  const state = applyVerifiedLocal(reference, finalized, now);
  if (!state.index(deployment.address)) throw new Error('Local deployment is missing');
  return { address: deployment.address, state, transaction: finalized };
}
