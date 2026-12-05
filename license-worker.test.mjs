import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './license-worker.mjs';

test('only eligible purchases receive an authentic offline receipt', async t => {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const env = { ALLOWED_ORIGINS: 'https://example.test', PRODUCT_ID: 'test-product',
    SIGNING_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', keys.privateKey)) };
  const device = crypto.randomUUID();
  const activate = () => worker.fetch(new Request('https://activation.example.test/', { method: 'POST',
    headers: { Origin: env.ALLOWED_ORIGINS }, body: JSON.stringify({ key: 'test', device }) }), env);
  let purchase = { product_id: env.PRODUCT_ID };
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    assert.equal(init.body.get('increment_uses_count'), 'false');
    return Response.json({ success: true, purchase });
  });
  const { payload, signature } = await (await activate()).json();
  assert.equal(JSON.parse(payload).device, device);
  const verify = value => crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, keys.publicKey,
    Buffer.from(signature, 'base64'), new TextEncoder().encode(value));
  assert.ok(await verify(payload));
  assert.equal(await verify(payload + ' '), false);
  for (const rejected of [{ refunded: true }, { chargebacked: true }, { disputed: true }, { subscription_id: 'monthly' }, { product_id: 'wrong' }]) {
    purchase = { product_id: env.PRODUCT_ID, ...rejected };
    assert.equal((await activate()).status, 403);
  }
});
