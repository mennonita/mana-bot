// Adapted from cloudflare/templates/llm-chat-app-template (MIT, see LICENSE).
import { cuenta } from './cuenta.js';
export { CuotaChat } from './cuota-chat.js';
export { CuentaPerfil } from './cuenta.js';
import { aportes, procesarRetirosPendientes } from './aportes.js';
import { preguntas, CORPUS_REVISION } from './preguntas.js';
import { ESTILO_HUMANIZER, formatearRespuesta } from './estilo.js';

const cases = new Map([
  ['detencion', {
    match: 'detencion OR defensa',
    evidence: {
      'mx-cnpp-derechos-persona-imputada-detenida': { publicId: 'cnpp-113', jurisdiccion: 'MX', url: 'https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPP.pdf#page=32' },
      'mx-jal-procuraduria-social-defensa-penal': { publicId: 'defensoria-jal', jurisdiccion: 'JAL', url: 'https://misprogramas.jalisco.gob.mx/programas/panel/programa/229' }
    }
  }],
  ['cobro', {
    match: 'cobro OR denuncia OR queja',
    evidence: {
      'mx-jal-fecc-denuncia-en-linea': { publicId: 'fiscalia-jal', jurisdiccion: 'JAL', url: 'https://fiscaliaanticorrupcion.jalisco.gob.mx/denuncia' },
      'mx-jal-cedhj-queja-en-linea': { publicId: 'cedhj-queja', jurisdiccion: 'JAL', url: 'https://cedhj.org.mx/formulario_queja' }
    }
  }],
  ['violencia', {
    match: 'violencia OR proteccion',
    evidence: {
      'mx-jal-violencia-mujeres-cjm-servicios': { publicId: 'cjm-servicios', jurisdiccion: 'JAL', url: 'https://redcjm.jalisco.gob.mx/paginared_servicios' },
      'mx-jal-violencia-mujeres-cjm-guadalajara': { publicId: 'cjm-sedes', jurisdiccion: 'JAL', url: 'https://redcjm.jalisco.gob.mx/paginared_sedes' }
    }
  }]
]);

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function isOfficialRow(row, expected) {
  if (!row || row.revision !== CORPUS_REVISION || row.jurisdiccion !== expected.jurisdiccion) return false;
  if (typeof row.titulo !== 'string' || !row.titulo.trim() || typeof row.fragmento !== 'string' || !row.fragmento.trim()) return false;
  try {
    const url = new URL(row.url);
    return url.protocol === 'https:' && url.href === expected.url && !url.username && !url.password;
  } catch {
    return false;
  }
}

async function retrieve(caseId, env) {
  const config = cases.get(caseId);
  const expectedIds = Object.keys(config.evidence);
  const result = await env.DB.prepare(
    'SELECT id, caso, jurisdiccion, titulo, url, revision, claves, fragmento ' +
    'FROM fuentes_fts ' +
    'WHERE fuentes_fts MATCH ? AND caso = ? AND jurisdiccion IN (\'MX\', \'JAL\') AND revision = ? ' +
    'AND id IN (?, ?) ORDER BY bm25(fuentes_fts) LIMIT 2'
  ).bind(config.match, caseId, CORPUS_REVISION, ...expectedIds).all();
  const rows = Array.isArray(result) ? result : result?.results;
  if (!Array.isArray(rows) || rows.length !== expectedIds.length) return null;
  if (new Set(rows.map(row => row.id)).size !== expectedIds.length) return null;
  if (expectedIds.some(id => !rows.some(row => row.id === id && isOfficialRow(row, config.evidence[id])))) return null;
  if (rows.some(row => row.caso !== caseId || !isOfficialRow(row, config.evidence[row.id]))) return null;
  return rows.map(row => ({ ...row, publicId: config.evidence[row.id].publicId }));
}

async function cacheKey(caseId, model, rows) {
  const material = JSON.stringify(rows.map(row => [
    row.id, row.caso, row.jurisdiccion, row.titulo, row.url,
    row.revision, row.claves, row.fragmento
  ]));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(material));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return [model, 'rag', CORPUS_REVISION, caseId, hex].join('/');
}

function responseSources(rows) {
  return rows.map(({ publicId, titulo, url, jurisdiccion, revision }) => ({ id: publicId, titulo, url, jurisdiccion, revision }));
}

function mostrarFichas(rows) {
  return reply({
    modo: 'fichas',
    text: rows.map(row => formatearRespuesta(row.fragmento)).join('\n\n'),
    sources: responseSources(rows)
  }, 503);
}

const CANTIDAD_CON_UNIDAD = /\b\d+(?:[.,]\d+)?\s*(?:por ciento|horas?|d[ií]as?|semanas?|mes(?:es)?|a[nñ]os?|minutos?|segundos?)\b|\b\d+(?:[.,]\d+)?\s*%/giu;

function normalizarCantidad(text) {
  return text.toLocaleLowerCase('es-MX').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/gu, ' ').trim();
}

function cantidadesRespaldadas(text, facts) {
  if (/(?:\+?\d[\s().-]*){8,}|\b(?:[01]?\d|2[0-3]):[0-5]\d\b|[\w.+-]+@[\w.-]+\.[A-Z]{2,}/iu.test(text)) return false;

  const sourcePattern = new RegExp(CANTIDAD_CON_UNIDAD.source, 'giu');
  const sourceQuantities = new Set(
    Array.from(facts.matchAll(sourcePattern), match => normalizarCantidad(match[0]))
  );
  let supported = true;
  const withoutQuantities = text.replace(CANTIDAD_CON_UNIDAD, quantity => {
    if (!sourceQuantities.has(normalizarCantidad(quantity))) {
      supported = false;
      return quantity;
    }
    return '';
  });
  return supported && !/\p{Number}/u.test(withoutQuantities);
}

async function explain(rows, env) {
  const facts = rows.map(row => row.fragmento).join('\n\n');
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.OPENAI_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      store: false,
      instructions: [
        'Resume en una o dos frases sencillas de español mexicano lo que dicen los extractos oficiales. Usa solo esos extractos. Evita consejos individuales, datos de contacto, citas, plazos, enlaces, promesas o afirmaciones que no aparezcan ahí. La aplicación mostrará aparte las fuentes consultadas.',
        ESTILO_HUMANIZER
      ].join('\n'),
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
  if (!cantidadesRespaldadas(text, facts)) return null;
  return formatearRespuesta(text);
}

export default {
  async scheduled(_evento, env) { await procesarRetirosPendientes(env); },
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (pathname === '/api/cuenta') return cuenta(request, env);
    if (pathname === '/api/preguntas') return preguntas(request, env);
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
    let rows;
    try {
      rows = await retrieve(body.caseId, env);
      if (!rows) return reply({}, 503);
      const key = await cacheKey(body.caseId, env.OPENAI_MODEL, rows);
      const cached = await env.DB.prepare('SELECT texto FROM explicaciones WHERE caso=? AND siguiente>unixepoch()').bind(key).first();
      if (cached?.texto) return reply({ text: formatearRespuesta(cached.texto), cached: true, sources: responseSources(rows) });
      if (cached) return cached.texto === null ? reply({}, 202) : mostrarFichas(rows);
      // Una llamada por caso, modelo y versión de fuentes cada cinco minutos,
      // incluso con asistentes en distintas redes.
      const claim = await env.DB.prepare(
        'INSERT INTO explicaciones(caso,texto,siguiente) VALUES (?,NULL,unixepoch()+300) ON CONFLICT(caso) DO UPDATE SET texto=NULL,siguiente=unixepoch()+300 WHERE siguiente<=unixepoch() RETURNING caso'
      ).bind(key).first();
      if (!claim) return reply({}, 202);
      const text = await explain(rows, env).catch(() => null);
      if (!text) {
        await env.DB.prepare("UPDATE explicaciones SET texto='' WHERE caso=?").bind(key).run();
        return mostrarFichas(rows);
      }
      const payload = { text, sources: responseSources(rows) };
      await env.DB.prepare('UPDATE explicaciones SET texto=? WHERE caso=?').bind(text, key).run();
      return reply({ ...payload, cached: false });
    } catch {
      return rows ? mostrarFichas(rows) : reply({}, 503);
    }
  }
};
