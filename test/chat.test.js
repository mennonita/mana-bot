import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../datos.sql', import.meta.url), 'utf8'));
  return { prepare(sql) {
    const statement = db.prepare(sql);
    return { bind(...values) {
      return { first: async () => statement.get(...values), run: async () => statement.run(...values) };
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

test('Cada caso utiliza una ficha fija y recibe una explicación en JSON', async t => {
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
    assert.deepEqual(await response.json(), { text: 'Texto simulado.', cached: false });
  }
  assert.equal(new Set(facts).size, 3);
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
  assert.deepEqual(await (await chat({caseId:'violencia'},bindings)).json(),
    {text:'El centro abre las 24 horas.',cached:true});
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
