// Test del límite de envíos de api/subscribe.js con fetch simulado.
// Uso: node scripts/ci/test-subscribe-rl.js
const assert = require('assert');
const handler = require('../../api/subscribe.js');

const ENV_KEYS = ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'BREVO_KEY'];
function mkRes() {
  return {
    code: null, body: null,
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    end() { return this; }
  };
}
let ipN = 0;
const newIp = () => '203.0.113.' + (++ipN);
const req = (ip, email) => ({ method: 'POST', headers: { 'x-forwarded-for': ip }, body: { email: email || 'a@b.co', nombre: 'Test' } });

// Upstash simulado: contador por clave. mode: 'ok' | 'down' | 'timeout' | '500'
function installFetch(mode, store) {
  const calls = [];
  global.fetch = async (url, opts) => {
    calls.push({ url, opts });
    if (String(url).includes('brevo.com')) return { status: 201, text: async () => '' };
    if (mode === 'down') throw new Error('boom');
    if (mode === 'timeout') {
      return new Promise((resolve, reject) => {
        opts.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e); });
      });
    }
    if (mode === '500') return { ok: false, status: 500, json: async () => ({}) };
    const cmds = JSON.parse(opts.body);
    const key = cmds[0][1];
    store[key] = (store[key] || 0) + 1;
    return { ok: true, status: 200, json: async () => [{ result: store[key] }, { result: store[key] === 1 ? 1 : 0 }] };
  };
  return calls;
}
async function send(ip) {
  const res = mkRes();
  await handler(req(ip), res);
  return res;
}
function setEnv(env) {
  for (const k of ENV_KEYS) delete process.env[k];
  Object.assign(process.env, env || {});
}
const UP = { KV_REST_API_URL: 'https://x.example', KV_REST_API_TOKEN: 'test', BREVO_KEY: 'k' };

(async () => {
  const origErr = console.error; console.error = () => {};

  // 1) Upstash OK: 5 pasan, el 6.º da 429 con el JSON de error del handler
  setEnv(UP);
  let store = {};
  let calls = installFetch('ok', store);
  let ip = newIp();
  for (let i = 1; i <= 5; i++) {
    const r = await send(ip);
    assert.strictEqual(r.code, 200, 'envío ' + i);
  }
  let r = await send(ip);
  assert.strictEqual(r.code, 429);
  assert.deepStrictEqual(r.body, { error: 'too many requests' });
  assert.strictEqual(store['rl:subscribe:' + ip], 6);
  const up = calls.find((c) => String(c.url).includes('x.example'));
  assert.strictEqual(up.url, 'https://x.example/pipeline');
  assert.strictEqual(up.opts.headers.Authorization, 'Bearer test');
  assert.deepStrictEqual(JSON.parse(up.opts.body), [['INCR', 'rl:subscribe:' + ip], ['EXPIRE', 'rl:subscribe:' + ip, 600, 'NX']]);

  // otra IP no se ve afectada
  r = await send(newIp());
  assert.strictEqual(r.code, 200);

  // 2) Variables UPSTASH_REDIS_REST_* también valen
  setEnv({ UPSTASH_REDIS_REST_URL: 'https://y.example/', UPSTASH_REDIS_REST_TOKEN: 't', BREVO_KEY: 'k' });
  store = {};
  calls = installFetch('ok', store);
  r = await send(newIp());
  assert.strictEqual(r.code, 200);
  assert.strictEqual(calls.find((c) => String(c.url).includes('y.example')).url, 'https://y.example/pipeline');

  // 3) Upstash caído (fetch lanza), 500 y timeout: no bloquea (fail-open al límite en memoria)
  for (const mode of ['down', '500', 'timeout']) {
    setEnv(UP);
    installFetch(mode, {});
    ip = newIp();
    const t0 = Date.now();
    r = await send(ip);
    assert.strictEqual(r.code, 200, 'Upstash ' + mode + ' debe pasar');
    if (mode === 'timeout') assert.ok(Date.now() - t0 < 3000, 'timeout 1,5 s');
    // y el límite en memoria sigue activo: el 6.º seguido da 429
    for (let i = 2; i <= 5; i++) assert.strictEqual((await send(ip)).code, 200);
    assert.strictEqual((await send(ip)).code, 429, 'memoria tras ' + mode);
  }

  // 4) Sin variables: límite en memoria
  setEnv({ BREVO_KEY: 'k' });
  installFetch('ok', {});
  ip = newIp();
  for (let i = 1; i <= 5; i++) assert.strictEqual((await send(ip)).code, 200);
  assert.strictEqual((await send(ip)).code, 429);

  // 5) El resto del handler sigue igual: método y email inválido
  r = mkRes(); await handler({ method: 'GET', headers: {} }, r);
  assert.strictEqual(r.code, 405);
  r = mkRes(); await handler({ method: 'POST', headers: { 'x-forwarded-for': newIp() }, body: { email: 'no' } }, r);
  assert.strictEqual(r.code, 400);

  console.error = origErr;
  console.log('test-subscribe-rl: OK');
})().catch((e) => { console.error(e); process.exit(1); });
