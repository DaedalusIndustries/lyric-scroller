// Deploy as a module Worker. Keep SIGNING_JWK in secret storage.
const encoder = new TextEncoder();
const scheme = { name: 'ECDSA', namedCurve: 'P-256' };
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (!origin || !(env.ALLOWED_ORIGINS || '').split(',').map(v => v.trim()).includes(origin)) {
      return new Response(null, { status: 403 });
    }
    const headers = { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin',
      'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store' };
    if (request.method === 'OPTIONS') return new Response(null, { headers });
    const reply = (status, body) => Response.json(body, { status, headers });
    if (request.method !== 'POST') return reply(405, {});
    let data;
    try { data = await request.json(); } catch { return reply(400, {}); }
    if (!data || typeof data.key !== 'string' || !data.key.trim() || data.key.length > 256 ||
        !/^[a-f0-9-]{36}$/.test(data.device || '')) return reply(400, {});
    try {
      const upstream = await fetch('https://api.gumroad.com/v2/licenses/verify', {
        method: 'POST', body: new URLSearchParams({ product_id: env.PRODUCT_ID,
          license_key: data.key.trim(), increment_uses_count: 'false' }), signal: AbortSignal.timeout(10000)
      });
      if (upstream.status === 404) return reply(403, {});
      if (!upstream.ok) return reply(503, {});
      const { success, purchase } = await upstream.json();
      if (!success || purchase?.product_id !== env.PRODUCT_ID || purchase.refunded ||
          purchase.chargebacked || (purchase.disputed && !purchase.dispute_won) || purchase.subscription_id) {
        return reply(403, {});
      }
      const payload = JSON.stringify({ app: 'lyric-scroller', device: data.device });
      const key = await crypto.subtle.importKey('jwk', JSON.parse(env.SIGNING_JWK), scheme, false, ['sign']);
      const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(payload));
      return reply(200, { payload, signature: btoa(String.fromCharCode(...new Uint8Array(signature))) });
    } catch { return reply(503, {}); }
  }
};
