// Adapted from cloudflare/templates/llm-chat-app-template (MIT, see LICENSE).
import { aportes } from './aportes.js';

const cases = new Map([
  ['detencion', 'Una persona adulta imputada tiene derecho a conocer el motivo de la detención, guardar silencio y comunicarse con un familiar y con su defensa. Puede solicitar un defensor público.'],
  ['cobro', 'La Fiscalía Anticorrupción de Jalisco recibe denuncias sobre posibles hechos de corrupción. La CEDHJ atiende quejas por posibles violaciones de derechos humanos de autoridades locales.'],
  ['violencia', 'El Centro de Justicia para las Mujeres de Guadalajara brinda atención gratuita las 24 horas, asesoría jurídica, apoyo psicológico y orientación para solicitar medidas de protección.']
]);

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function explain(facts, env) {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.OPENAI_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      store: false,
      instructions: 'Explica la ficha en dos frases sencillas de español mexicano, en texto plano. Usa solo los hechos de la ficha. Evita consejos individuales, datos de contacto, citas, plazos, enlaces o promesas.',
      input: facts,
      max_output_tokens: 650
    }),
    signal: AbortSignal.timeout(11000)
  });
  if (!response.ok) return null;
  const data = await response.json();
  if (data.status !== 'completed') return null;
  const text = data.output?.find(item => item.type === 'message')?.content
    ?.find(part => part.type === 'output_text')?.text?.trim();
  if (!text || text.length > 600 || /https?:|www\.|art[ií]culo|\b(?:fracci[oó]n|tel[eé]fono)\b/i.test(text)) return null;
  const numericText = facts.includes('24 horas') ? text.replace(/\b24 horas\b/gi, '') : text;
  if (/\p{Number}/u.test(numericText)) return null;
  return text;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (pathname === '/api/aportes' || pathname === '/api/retirar') {
      return aportes(request, env, pathname === '/api/retirar');
    }
    const enabled = Boolean(env.OPENAI_API_KEY && env.OPENAI_MODEL && env.DB);
    if (pathname === '/api/status') return reply({ enabled });
    if (pathname !== '/api/chat') return reply({}, 404);
    if (request.method !== 'POST') return reply({}, 405);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({}, 415);
    const body = await request.json().catch(() => null);
    if (!cases.has(body?.caseId) || Object.keys(body).length !== 1) return reply({}, 400);
    if (!enabled) return reply({}, 503);
    try {
      const key = [env.OPENAI_MODEL, 'v2', body.caseId].join('/');
      const cached = await env.DB.prepare('SELECT texto FROM explicaciones WHERE caso=? AND siguiente>unixepoch()').bind(key).first();
      if (cached?.texto) return reply({ text: cached.texto, cached: true });
      if (cached) return reply({}, cached.texto === null ? 202 : 503);
      // Una llamada por caso cada cinco minutos, incluso con asistentes en distintas redes.
      const claim = await env.DB.prepare(
        'INSERT INTO explicaciones(caso,texto,siguiente) VALUES (?,NULL,unixepoch()+300) ON CONFLICT(caso) DO UPDATE SET texto=NULL,siguiente=unixepoch()+300 WHERE siguiente<=unixepoch() RETURNING caso'
      ).bind(key).first();
      if (!claim) return reply({}, 202);
      const text = await explain(cases.get(body.caseId), env).catch(() => null);
      if (!text) {
        await env.DB.prepare("UPDATE explicaciones SET texto='' WHERE caso=?").bind(key).run();
        return reply({}, 503);
      }
      await env.DB.prepare('UPDATE explicaciones SET texto=? WHERE caso=?').bind(text,key).run();
      return reply({ text, cached: false });
    } catch {
      return reply({}, 503);
    }
  }
};
