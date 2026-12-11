import { opciones } from '../public/aportar/catalogo.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PENDIENTE = 'retiro-d1:';
const CAMPOS = Object.keys(opciones);
const reply = (body, status) => Response.json(body, {status, headers:{'Cache-Control':'no-store'}});

async function huella(folio) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(folio)));
  return Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('');
}
function cuotaDiaria(error) {
  return [error?.message, error?.cause?.message, String(error?.cause || '')].some(msg =>
    /exceeded D1's free tier daily row write limit/i.test(msg || ''));
}
async function escribirKV(operacion) {
  // Dos operaciones en el mismo folio pueden llegar dentro del límite de 1 escritura/s de KV.
  try { await operacion(); }
  catch (error) {
    if (!/\b429\b|too many (?:requests|writes)/i.test(error?.message || '')) throw error;
    await new Promise(r => setTimeout(r, 1100));
    await operacion();
  }
}
function basePrimaria(db) {
  return db.withSession ? db.withSession('first-primary') : db;
}
async function existe(db, folio) {
  return Boolean(await db.prepare('SELECT 1 AS existe FROM aportes WHERE folio=?').bind(folio).first());
}
async function borrarD1(db, folio) {
  const resultado = await db.prepare('DELETE FROM aportes WHERE folio=?').bind(folio).run();
  if (resultado?.success === false) throw new Error(resultado.error || 'Error de D1.');
}
async function aportarKV(kv, db, folio, hash, body) {
  if (await kv.get('retirado:' + hash)) return reply({ok:false, retirado:true},409);
  const clave = 'aporte:' + hash;
  // El mismo folio nunca debe duplicar un registro de la instalación previa.
  if (!(await kv.get(clave)) && !(await existe(db, folio))) {
    const datos = Object.fromEntries(CAMPOS.map(k => [k,body[k]]));
    await escribirKV(() => kv.put(clave,JSON.stringify(datos)));
    if (await kv.get('retirado:' + hash)) {
      await escribirKV(() => kv.delete(clave));
      return reply({ok:false, retirado:true},409);
    }
  }
  return reply({ok:true},201);
}
async function retirarKV(kv, db, folio, hash) {
  // No confiar en una lectura negativa de la aportación: la réplica puede no haber visto aún el alta.
  const marca = 'retirado:' + hash;
  if (!(await kv.get(marca))) await escribirKV(() => kv.put(marca,'1'));
  await escribirKV(() => kv.delete('aporte:' + hash));
  if (!(await existe(db, folio))) return reply({ok:true},200);
  const pendiente = PENDIENTE + hash;
  try {
    await borrarD1(db,folio);
  } catch (error) {
    if (!cuotaDiaria(error)) throw error;
    // El UUID solo se conserva en esta cola privada mientras D1 necesita el dato original.
    if (await kv.get(pendiente) !== folio) await escribirKV(() => kv.put(pendiente,folio));
    return reply({ok:true, pendiente:true},202);
  }
  if (await kv.get(pendiente)) await escribirKV(() => kv.delete(pendiente));
  return reply({ok:true},200);
}

export async function procesarRetirosPendientes(env) {
  const kv = env.APORTES_KV;
  if (!kv || !env.DB) return;
  const db = basePrimaria(env.DB);
  const {keys} = await kv.list({prefix:PENDIENTE, limit:15});
  for (const {name} of keys) {
    const folio = await kv.get(name);
    if (!folio) continue;
    if (!UUID.test(folio) || name !== PENDIENTE + await huella(folio)) throw new Error('Marcador de retiro inválido.');
    try { await borrarD1(db,folio); }
    catch (error) {
      if (cuotaDiaria(error)) return;
      throw error;
    }
    await escribirKV(() => kv.delete(name));
  }
}

export async function aportes(request, env, retirar) {
  if (request.method !== 'POST' && request.method !== 'DELETE') return reply({},405);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({},415);
  if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin) return reply({},403);
  if (!env.DB || !env.FORM_LIMIT) return reply({},503);
  const borrar = retirar || request.method === 'DELETE';
  try {
    const limit = await env.FORM_LIMIT.limit({key:'aportes-hackaton'});
    if (!limit.success) return reply({},429);
    const body = await request.json().catch(()=>null);
    const folio = body?.folio;
    if (typeof folio !== 'string' || !UUID.test(folio)) return reply({},400);
    if (borrar ? Object.keys(body).length !== 1 :
      Object.keys(body).length !== CAMPOS.length + 1 || !CAMPOS.every(k => opciones[k].includes(body[k]))) return reply({},400);
    const db = basePrimaria(env.DB);
    if (env.APORTES_KV) {
      const hash = await huella(folio);
      return await (borrar ? retirarKV(env.APORTES_KV,db,folio,hash) : aportarKV(env.APORTES_KV,db,folio,hash,body));
    }
    if (borrar) {
      await borrarD1(db,folio);
      return reply({ok:true},200);
    }
    await db.prepare('INSERT INTO aportes (folio,estado,materia,barrera,alternativa) VALUES (?,?,?,?,?) ON CONFLICT(folio) DO NOTHING')
      .bind(folio,...CAMPOS.map(k => body[k])).run();
    return reply({ok:true},201);
  } catch { return reply({ok:false},503); }
}
