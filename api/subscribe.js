const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_FIELD_LEN = 100;

// Rate limit en dos capas. 1) Upstash Redis (REST, mismas variables que
// api/evento.js): límite real por IP compartido entre instancias, 5 envíos por
// 10 min con clave rl:subscribe:<ip>. 2) Si Upstash no está configurado o falla
// (timeout 1,5 s), se usa el límite best-effort en memoria de siempre: nunca
// se bloquea el formulario por un fallo del store.
const hits = new Map();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;
const RL_MAX = 5;
const RL_TTL_SECONDS = 600;
const RL_TIMEOUT_MS = 1500;

// Flujos "fire-and-forget" de app.js: no muestran error al usuario porque la
// conversión real ya quedó registrada por otro canal (calendario/WhatsApp).
// Si Brevo falla ahí, avisamos por Telegram para no perder visibilidad.
const SILENT_SOURCES = new Set(['precapture', 'post_booking_whatsapp', 'post_booking_email']);

async function notifyTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text })
    });
  } catch (e) {
    console.error('Telegram notify failed', e);
  }
}

function isRateLimitedMemory(ip) {
  const now = Date.now();
  const entry = hits.get(ip) || { count: 0, start: now };
  if (now - entry.start > WINDOW_MS) {
    entry.count = 0;
    entry.start = now;
  }
  entry.count += 1;
  hits.set(ip, entry);
  return entry.count > MAX_PER_WINDOW;
}

// INCR + EXPIRE NX en un solo pipeline: la clave nunca queda sin TTL aunque la
// petición se corte, y el TTL solo se fija en la primera visita de la ventana.
async function upstashIncr(url, token, key, signal) {
  const response = await fetch(url.replace(/\/+$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify([['INCR', key], ['EXPIRE', key, RL_TTL_SECONDS, 'NX']]),
    signal
  });
  if (!response || !response.ok) throw new Error('upstash status ' + (response && response.status));
  const data = await response.json();
  const item = Array.isArray(data) ? data[0] : null;
  if (!item || item.error !== undefined || typeof item.result !== 'number') throw new Error('upstash respuesta inesperada');
  return item.result;
}

// true = pasado el límite. Ante cualquier fallo de Upstash cae al límite en memoria.
async function isRateLimited(ip) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return isRateLimitedMemory(ip);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RL_TIMEOUT_MS);
  try {
    const count = await upstashIncr(url, token, 'rl:subscribe:' + ip, controller.signal);
    return count > RL_MAX;
  } catch (err) {
    console.error('subscribe: Upstash no disponible, límite en memoria', err && err.name);
    return isRateLimitedMemory(ip);
  } finally {
    clearTimeout(timer);
  }
}

function clean(value) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, MAX_FIELD_LEN);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).end();
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  if (await isRateLimited(ip)) {
    return res.status(429).json({ error: 'too many requests' });
  }

  const email = clean((req.body || {}).email);
  const nombre = clean((req.body || {}).nombre);
  const nivel = clean((req.body || {}).nivel);
  const objetivo = clean((req.body || {}).objetivo);
  const source = clean((req.body || {}).source) || 'post_booking';

  if (!email || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'valid email required' });
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
        'api-key': process.env.BREVO_KEY || ''
      },
      body: JSON.stringify({
        email,
        attributes: { FIRSTNAME: nombre, NIVEL: nivel, OBJETIVO: objetivo, SOURCE: source },
        listIds: [3],
        updateEnabled: true
      })
    });

    const status = response.status;
    // 201 created, 204 updated — both are success
    if (status === 201 || status === 204) {
      return res.status(200).json({ ok: true });
    }
    const body = await response.text();
    console.error('Brevo API error', status, body);
    if (SILENT_SOURCES.has(source)) {
      await notifyTelegram(`[My English Spot] Falló alta en Brevo (formulario silencioso, source=${source}). Status ${status}.`);
    }
    return res.status(502).json({ error: 'subscription service error' });
  } catch (err) {
    console.error('Brevo request failed', err);
    if (SILENT_SOURCES.has(source)) {
      await notifyTelegram(`[My English Spot] Falló alta en Brevo (formulario silencioso, source=${source}). Excepción: ${err.message}`);
    }
    return res.status(502).json({ error: 'subscription service error' });
  }
}
