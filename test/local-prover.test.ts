import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestLocalProver, residencyPreimage } from '../src/local-prover.ts';

test('only sends binary data to the fixed loopback endpoint and refuses redirects', async () => {
  const payload = Uint8Array.of(1, 2, 3);
  const transport: typeof fetch = async (url, init) => {
    assert.equal(url, 'http://127.0.0.1:6300/prove');
    assert.equal(init?.method, 'POST');
    assert.equal(init?.redirect, 'error');
    assert.equal(init?.credentials, 'omit');
    assert.deepEqual(init?.body, payload);
    return new Response(Uint8Array.of(4), { headers: { 'Content-Type': 'application/octet-stream' } });
  };
  assert.deepEqual(await requestLocalProver('prove', payload, transport), Uint8Array.of(4));
});

test('does not log or surface the proof server error body', async () => {
  const transport = async () => new Response('synthetic-private-input', { status: 422 });
  await assert.rejects(requestLocalProver('check', Uint8Array.of(1), transport), {
    message: 'Local proof server /check returned HTTP 422',
  });
});

test('rejects empty and non-binary responses instead of reporting proof success', async () => {
  await assert.rejects(requestLocalProver('prove', Uint8Array.of(1), async () => new Response(null)), /Empty/);
  await assert.rejects(requestLocalProver('prove', Uint8Array.of(1), async () => new Response('<html>')), /response type/);
});

test('requires exactly one compiled residency trace', () => {
  assert.throws(() => residencyPreimage([]), /one compiled proveResidency/);
});
