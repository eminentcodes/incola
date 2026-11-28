import { proofDataIntoSerializedPreimage } from '@midnight-ntwrk/compact-runtime';
import type { CallProofData } from '@midnight-ntwrk/compact-runtime';
import { createCheckPayload, createProvingPayload, parseCheckResult } from '@midnight-ntwrk/ledger-v9';
import type { ProvingKeyMaterial, ProvingProvider } from '@midnight-ntwrk/ledger-v9';

type ProverOperation = 'check' | 'prove';

export function residencyPreimage(trace: readonly CallProofData[]): Uint8Array {
  if (trace.length !== 1 || trace[0].circuitId !== 'proveResidency') {
    throw new Error('Expected one compiled proveResidency call');
  }
  const call = trace[0];
  return proofDataIntoSerializedPreimage(call.input, call.output, call.publicTranscript,
    call.privateTranscriptOutputs, call.circuitId);
}

export async function requestLocalProver(operation: ProverOperation, payload: Uint8Array, transport = fetch) {
  if (operation !== 'check' && operation !== 'prove') throw new Error('Unknown local prover operation');
  const response = await transport(`http://127.0.0.1:6300/${operation}`, {
    method: 'POST', redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(300_000),
    headers: { 'Content-Type': 'application/octet-stream' }, body: Uint8Array.from(payload),
  });
  if (!response.ok) throw new Error(`Local proof server /${operation} returned HTTP ${response.status}`);
  const mediaType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (mediaType && mediaType !== 'application/octet-stream') throw new Error(`Unexpected /${operation} response type`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length) throw new Error(`Empty /${operation} response`);
  return bytes;
}

export function localResidencyProvider(keys: ProvingKeyMaterial, transport = fetch, circuit = 'proveResidency'): ProvingProvider {
  const requireResidency = (location: string) => {
    if (location !== circuit) throw new Error('Unknown local proving key');
    return keys;
  };
  return {
    lookupKey: async (location) => requireResidency(location),
    check: async (preimage, location) => parseCheckResult(await requestLocalProver('check',
      createCheckPayload(preimage, requireResidency(location).ir), transport)),
    prove: async (preimage, location, binding) => requestLocalProver('prove',
      createProvingPayload(preimage, binding, requireResidency(location)), transport),
  };
}
