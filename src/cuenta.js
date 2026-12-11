const MAX_BODY = 24 * 1024;
const MAX_CIPHER = 16 * 1024;
const PAGES_ORIGIN = 'https://mana-bot-mx.pages.dev';

function respuesta(body, status = 200, extra = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...extra } });
}

function error(status) {
  return respuesta({ error: 'No se pudo completar la operación de cuenta.' }, status);
}

function base64url(value, minimum, maximum) {
  if (typeof value !== 'string' || value.length < Math.ceil(minimum * 4 / 3) ||
      value.length > Math.ceil(maximum * 4 / 3) || !/^[A-Za-z0-9_-]+$/.test(value)) return false;
  try {
    const standard = value.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = atob(standard);
    return bytes.length >= minimum && bytes.length <= maximum && btoa(bytes).replace(/=+$/, '') === standard;
  } catch { return false; }
}

function campos(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function operacionValida(value) {
  const formatos = { crear: ['accion', 'paquete'], leer: ['accion'],
    guardar: ['accion', 'version', 'paquete'], eliminar: ['accion', 'version'] };
  if (typeof value?.accion !== 'string' || !Object.hasOwn(formatos, value.accion) || !campos(value, formatos[value.accion])) return false;
  if ('version' in value && (!Number.isSafeInteger(value.version) || value.version < 1)) return false;
  if ('paquete' in value) {
    const p = value.paquete;
    return campos(p, ['iv', 'contenido']) && base64url(p.iv, 12, 12) && base64url(p.contenido, 16, MAX_CIPHER);
  }
  return true;
}

async function leerCuerpo(request) {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return { fallo: 413 };
  const reader = request.body?.getReader();
  if (!reader) return { fallo: 400 };
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) { await reader.cancel(); return { fallo: 413 }; }
      text += decoder.decode(value, { stream: true });
    }
    const body = JSON.parse(text + decoder.decode());
    return operacionValida(body) ? { body } : { fallo: 400 };
  } catch { return { fallo: 400 }; }
  finally { reader.releaseLock(); }
}

export async function cuenta(request, env) {
  if (request.method !== 'POST') return respuesta({}, 405, { Allow: 'POST' });
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return error(415);
  const origin = request.headers.get('Origin');
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site' ||
      (origin !== null && origin !== new URL(request.url).origin && origin !== PAGES_ORIGIN)) return error(403);
  const authorization = request.headers.get('Authorization') || '';
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(authorization);
  if (!match || !base64url(match[1], 32, 32)) return error(401);
  if (!env.FORM_LIMIT || !env.CUENTAS) return error(503);
  try {
    const { success } = await env.FORM_LIMIT.limit({ key: 'cuenta:' + (request.headers.get('CF-Connecting-IP') || 'local') });
    if (!success) return respuesta({}, 429, { 'Retry-After': '60' });
    const { body, fallo } = await leerCuerpo(request);
    if (fallo) return error(fallo);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(match[1]));
    const name = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
    const stub = env.CUENTAS.get(env.CUENTAS.idFromName(name));
    return await stub.fetch('https://cuenta.internal/operacion', { method: 'POST', body: JSON.stringify(body) });
  } catch { return error(503); }
}

// The SQLite-backed synchronous KV interface keeps the version check and write atomic.
export class CuentaPerfil {
  constructor(state) { this.storage = state.storage; }

  async fetch(request) {
    const operation = await request.json();
    return this.storage.transactionSync(() => {
      const db = this.storage.kv;
      const current = db.get('perfil');
      if (operation.accion === 'crear') {
        if (current !== undefined) return error(409);
        const profile = { version: 1, paquete: operation.paquete };
        db.put('perfil', profile);
        return respuesta(profile);
      }
      if (!current || current.eliminada) return error(404);
      if (operation.accion === 'leer') return respuesta(current);
      if (operation.version !== current.version) return error(409);
      if (operation.accion === 'eliminar') {
        db.put('perfil', { eliminada: true });
        return respuesta({ eliminada: true });
      }
      if (operation.accion !== 'guardar') return error(400);
      const profile = { version: current.version + 1, paquete: operation.paquete };
      db.put('perfil', profile);
      return respuesta(profile);
    });
  }
}
