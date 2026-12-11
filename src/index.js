// Adapted from cloudflare/templates/llm-chat-app-template (MIT, see LICENSE).
const cases = new Map([
  ['detencion', 'Una persona adulta imputada tiene derecho a conocer el motivo de la detención, guardar silencio y comunicarse con un familiar y con su defensa. Puede solicitar un defensor público.'],
  ['cobro', 'La Fiscalía Anticorrupción de Jalisco recibe denuncias sobre posibles hechos de corrupción. La CEDHJ atiende quejas por posibles violaciones de derechos humanos de autoridades locales.'],
  ['violencia', 'El Centro de Justicia para las Mujeres de Guadalajara brinda atención gratuita, asesoría jurídica, apoyo psicológico y orientación para solicitar medidas de protección.']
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
  if (!text || text.length > 600 || /https?:|www\.|\d/i.test(text)) return null;
  return text;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const enabled = Boolean(env.OPENAI_API_KEY && env.OPENAI_MODEL && env.CHAT_LIMIT);
    if (pathname === '/api/status') return reply({ enabled });
    if (pathname !== '/api/chat') return reply({}, 404);
    if (request.method !== 'POST') return reply({}, 405);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({}, 415);
    const body = await request.json().catch(() => null);
    if (!cases.has(body?.caseId) || Object.keys(body).length !== 1) return reply({}, 400);
    if (!enabled) return reply({}, 503);
    try {
      const key = request.headers.get('CF-Connecting-IP') || 'local';
      const { success } = await env.CHAT_LIMIT.limit({ key });
      if (!success) return reply({}, 429);
      const text = await explain(cases.get(body.caseId), env);
      return text ? reply({ text }) : reply({}, 503);
    } catch {
      return reply({}, 503);
    }
  }
};
