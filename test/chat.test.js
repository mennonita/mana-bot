import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../datos.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../fuentes.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../fuentes-ampliadas.sql', import.meta.url), 'utf8'));
  return { exec(sql) { return db.exec(sql); }, prepare(sql) {
    const statement = db.prepare(sql);
    return { bind(...values) {
      return { first: async () => statement.get(...values), run: async () => statement.run(...values), all: async () => ({ results: statement.all(...values) }) };
    } };
  } };
}
const env = {
  OPENAI_MODEL: 'modelo-de-prueba',
  OPENAI_API_KEY: 'simulacion-local',
  DB: database()
};

function chat(body, bindings = env) {
  return worker.fetch(new Request('https://demo.example/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  }), bindings);
}

test('Un entorno sin clave ofrece solo la experiencia preparada', async () => {
  const status = await worker.fetch(new Request('https://demo.example/api/status'), {});
  assert.deepEqual(await status.json(), { enabled: false });
  assert.equal((await chat({ caseId: 'detencion' }, {})).status, 503);
});

test('El endpoint solo recibe casos del catálogo', async () => {
  for (const input of [null, {}, { caseId: 'otro' }, { caseId: 'violencia', relato: 'texto' }]) {
    assert.equal((await chat(input)).status, 400);
  }
});

test('Cada caso recupera sus fragmentos oficiales y adjunta las fuentes', async t => {
  const facts = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    facts.push(body.input);
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: 'Texto simulado.' }] }
    ] });
  });
  for (const caseId of ['detencion', 'cobro', 'violencia']) {
    const response = await chat({ caseId });
    assert.equal(response.status, 200);
    const answer = await response.json();
    assert.equal(answer.text, 'Texto simulado.');
    assert.equal(answer.cached, false);
    assert.equal(answer.sources.length, 2);
    assert(answer.sources.every(source => source.url.startsWith('https://') && source.titulo && source.jurisdiccion && source.revision === '2026-12-11.2'));
    const expectedIds = {
      detencion: ['cnpp-113', 'defensoria-jal'],
      cobro: ['fiscalia-jal', 'cedhj-queja'],
      violencia: ['cjm-servicios', 'cjm-sedes']
    };
    assert.deepEqual(answer.sources.map(source => source.id).sort(), expectedIds[caseId].sort());
  }
  assert.equal(new Set(facts).size, 3);
  assert.match(facts[0], /guardar silencio/i);
  assert.match(facts[1], /Fiscalía Especializada en Combate a la Corrupción/i);
  assert.match(facts[2], /órdenes y medidas de protección/i);
});

test('El público comparte la explicación sin gastar una llamada por persona', async t => {
  const bindings = { ...env, DB: database() };
  let count = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    count++;
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: 'El centro abre las 24 horas.' }] }
    ] });
  });
  const batch = await Promise.all(Array.from({length: 150}, () => chat({caseId:'violencia'}, bindings)));
  assert(batch.every(r => [200,202].includes(r.status)));
  assert.equal(count, 1);
  const cached = await (await chat({caseId:'violencia'},bindings)).json();
  assert.equal(cached.text, 'El centro abre las 24 horas.');
  assert.equal(cached.cached, true);
  assert.deepEqual(cached.sources.map(source => source.id).sort(), ['cjm-sedes', 'cjm-servicios']);
});


test('La respuesta se bloquea si falta una fuente oficial esperada', async t => {
  const bindings = { ...env, DB: database() };
  bindings.DB.exec("DELETE FROM fuentes_fts WHERE id='mx-jal-cedhj-queja-en-linea'");
  let count = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    count++;
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: 'Texto simulado.' }] }
    ] });
  });
  assert.equal((await chat({ caseId: 'cobro' }, bindings)).status, 503);
  assert.equal(count, 0);
});

test('La URL canónica y el fragmento de cada fuente deben ser válidos', async t => {
  let count = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    count++;
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: 'Texto simulado.' }] }
    ] });
  });
  for (const sql of [
    "UPDATE fuentes_fts SET url='https://redcjm.jalisco.gob.mx/paginared_sedes' WHERE id='mx-jal-violencia-mujeres-cjm-servicios'",
    "UPDATE fuentes_fts SET fragmento='   ' WHERE id='mx-jal-violencia-mujeres-cjm-servicios'"
  ]) {
    const bindings = { ...env, DB: database() };
    bindings.DB.exec(sql);
    assert.equal((await chat({ caseId: 'violencia' }, bindings)).status, 503);
  }
  assert.equal(count, 0);
});

test('El cambio de un fragmento invalida el cache aunque conserve el ID y la revisión', async t => {
  const bindings = { ...env, DB: database() };
  let count = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    count++;
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: 'Texto simulado.' }] }
    ] });
  });
  const first = await chat({ caseId: 'cobro' }, bindings);
  assert.equal(first.status, 200);
  bindings.DB.exec("UPDATE fuentes_fts SET fragmento='La Fiscalía recibe denuncias de corrupción en línea.' WHERE id='mx-jal-fecc-denuncia-en-linea'");
  const second = await chat({ caseId: 'cobro' }, bindings);
  assert.equal(second.status, 200);
  assert.equal((await second.json()).cached, false);
  assert.equal(count, 2);
});

test('Un dato numérico ajeno a la ficha o un enlace activa el respaldo', async t => {
  let candidate;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'completed', output: [
    { type: 'message',content:[{ type:'output_text',text:candidate }] }
  ] }));
  for (candidate of ['El plazo es de 48 horas.', 'Llama al 911.', 'Consulta https://example.com']) {
    assert.equal((await chat({caseId:'violencia'}, {...env,DB:database()})).status,503);
  }
});

test('Un error de OpenAI conserva el respaldo y limita reintentos', async t => {
  const bindings = {...env,DB:database()};
  const mock = t.mock.method(globalThis,'fetch',async()=>Response.error());
  for (let i=0; i<2; i++) assert.equal((await chat({caseId:'cobro'},bindings)).status,503);
  assert.equal(mock.mock.callCount(),1);
});

test('Aporte anónimo, reintento y retiro con folio',async()=>{
  const bindings={DB:database(),FORM_LIMIT:{limit:async()=>({success:true})}};
  const send=(path,data)=>worker.fetch(new Request('https://demo.example/api/'+path,{
    method:'POST', headers:{'content-type':'application/json'},body:JSON.stringify(data)
  }),bindings);
  const folio=crypto.randomUUID();
  const aporte={folio,estado:'Jalisco',materia:'Administrativa',barrera:'Trámite sin respuesta',alternativa:'Consultar el procedimiento oficial'};
  assert.equal((await send('aportes',{...aporte,correo:'dato ficticio'})).status,400);
  assert.equal((await send('aportes',{...aporte,barrera:'Texto libre'})).status,400);
  for(let i=0;i<2;i++) assert.equal((await send('aportes',aporte)).status,201);
  const get=()=>bindings.DB.prepare('SELECT revision FROM aportes WHERE folio=?').bind(folio).first();
  assert.equal((await get()).revision,'pendiente');
  assert.equal((await send('retirar',{folio})).status,200);
  assert.equal(await get(),undefined);
});

test('Si falla la IA guiada, ofrece los mismos extractos oficiales mientras se recupera', async t => {
  const bindings = { ...env, DB: database() };
  const provider = t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 503 }));
  for (let i = 0; i < 2; i++) {
    const response = await chat({ caseId: 'detencion' }, bindings);
    assert.equal(response.status, 503);
    const data = await response.json();
    assert.equal(data.modo, 'fichas');
    assert.match(data.text, /guardar silencio/i);
    assert.deepEqual(data.sources.map(f => f.id).sort(), ['cnpp-113', 'defensoria-jal']);
  }
  assert.equal(provider.mock.callCount(), 1);
});

test('Una caché sin cuota conserva los fragmentos ya verificados', async () => {
  const db = database();
  const bindings = { ...env, DB: { prepare(sql) {
    if (sql.startsWith('INSERT INTO explicaciones')) throw new Error('daily write limit');
    return db.prepare(sql);
  } } };
  const res = await chat({caseId:'detencion'}, bindings);
  const body = await res.json();
  assert.equal(body.modo, 'fichas');
  assert.equal(body.sources.length, 2);
});
