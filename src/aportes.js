import { opciones } from '../public/aportar/catalogo.js';

export async function aportes(request, env, retirar) {
  const reply = (body, status) => Response.json(body, {status, headers:{'Cache-Control':'no-store'}});
  if (request.method !== 'POST') return reply({},405);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({},415);
  if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin) return reply({},403);
  if (!env.DB || !env.FORM_LIMIT) return reply({},503);
  const limit = await env.FORM_LIMIT.limit({key:'aportes-hackaton'});
  if (!limit.success) return reply({},429);
  const body = await request.json().catch(()=>null);
  const folio = body?.folio;
  if (typeof folio !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(folio)) return reply({},400);
  if (retirar && Object.keys(body).length === 1) {
    await env.DB.prepare('DELETE FROM aportes WHERE folio=?').bind(folio).run();
    return reply({ok:true},200);
  }
  if (retirar || Object.keys(body).length !== 5 || !Object.entries(opciones).every(([key,items])=>items.includes(body[key]))) return reply({},400);
  await env.DB.prepare('INSERT INTO aportes (folio,estado,materia,barrera,alternativa) VALUES (?,?,?,?,?) ON CONFLICT(folio) DO NOTHING')
    .bind(folio,body.estado,body.materia,body.barrera,body.alternativa).run();
  return reply({ok:true},201);
}
