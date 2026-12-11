import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import worker, { CuotaChat } from '../src/index.js';
import { reservarCuotaChat } from '../src/cuota-chat.js';

const inicio = Date.UTC(2026, 11, 11, 12, 0, 15);
const minuto = Math.floor(inicio / 60000);
const dia = Math.floor(inicio / 86400000);

function entorno(porMinuto, diario) {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE chat_cuota(minuto INTEGER PRIMARY KEY,total INTEGER NOT NULL)');
  db.prepare('INSERT INTO chat_cuota VALUES (?,?),(?,?)').run(minuto, porMinuto, -dia - 1, diario);
  db.exec('PRAGMA query_only=ON');
  let lecturas = 0;
  const env = { DB: { prepare(sql) {
    const stmt = db.prepare(sql);
    return { bind: (...args) => ({ all: async () => {
      lecturas++;
      await new Promise(resolve => setImmediate(resolve));
      return { results: stmt.all(...args) };
    } }) };
  } } };
  const valores = new Map();
  const storage = { kv: valores, transactionSync: callback => callback() };
  storage.kv.put = (key, value) => valores.set(key, structuredClone(value));
  let listo, objeto;
  function iniciar() {
    objeto = new CuotaChat({ storage, blockConcurrencyWhile(fn) { listo = fn(); } }, env);
  }
  iniciar();
  const namespace = {
    idFromName(nombre) { assert.equal(nombre, 'chat-global'); return nombre; },
    get: () => ({ async fetch(url, init) {
      assert.equal(init.method, 'POST');
      assert.equal(init.body, undefined);
      await listo;
      return objeto.fetch(new Request(url, init));
    } })
  };
  return { reservar: () => reservarCuotaChat(namespace), iniciar, valores, namespace, db, lecturas: () => lecturas };
}

test('Importa ambos saldos una sola vez y reserva simultáneamente sin rebasar el minuto', async t => {
  let ahora = inicio;
  t.mock.method(Date, 'now', () => ahora);
  const e = entorno(198, 35);
  const resultados = await Promise.all(Array.from({ length: 8 }, e.reservar));
  assert.equal(resultados.filter(r => r === 0).length, 2);
  assert.equal(resultados.filter(r => r === 45).length, 6);
  assert.equal(e.lecturas(), 1);
  e.iniciar();
  assert.equal(await e.reservar(), 45);
  ahora += 60000;
  assert.equal(await e.reservar(), 0);
  assert.equal(e.lecturas(), 1);
  assert.deepEqual([...e.valores.values()], [{ dia, minuto: minuto + 1, diario: 38, porMinuto: 1 }]);
});

test('Respeta el tope diario sin gastar reservas rechazadas y renueva ambos contadores a medianoche UTC', async t => {
  let ahora = inicio;
  t.mock.method(Date, 'now', () => ahora);
  const e = entorno(0, 1499);
  const resultados = await Promise.all(Array.from({ length: 10 }, e.reservar));
  assert.equal(resultados.filter(r => r === 0).length, 1);
  assert.equal(resultados.filter(r => r === 43185).length, 9);
  ahora += 60000;
  assert.equal(await e.reservar(), 43125);
  ahora = (dia + 1) * 86400000;
  assert.deepEqual(await Promise.all([e.reservar(), e.reservar()]), [0, 0]);
  assert.equal(e.lecturas(), 1);
  assert.deepEqual([...e.valores.values()], [{ dia: dia + 1, minuto: ahora / 60000, diario: 2, porMinuto: 2 }]);
});

test('Una importación que cruza de minuto conserva el saldo diario y renueva el minuto', async t => {
  let ahora = inicio;
  t.mock.method(Date, 'now', () => ahora);
  const e = entorno(200, 1499);
  ahora += 60000;
  assert.equal(await e.reservar(), 0);
  assert.equal(await e.reservar(), 43125);
});

test('La consulta pública solo llama a OpenAI tras una reserva válida del objeto global', async t => {
  t.mock.method(Date, 'now', () => inicio);
  const e = entorno(0, 0);
  const env = { CUOTA_CHAT: e.namespace, CHAT_LIMIT: { limit: async () => ({ success: true }) },
    DB: { prepare(sql) {
      assert.match(sql, /^SELECT .* FROM fuentes_fts /);
      return { bind: () => ({ all: async () => ({ results: [] }) }) };
    } }, OPENAI_API_KEY: 'simulada', OPENAI_MODEL: 'simulado' };
  const api = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: 'ESTADO' }] }
    ] });
  });
  const consultar = () => worker.fetch(new Request('https://demo.example/api/preguntas', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pregunta: '¿Dónde presento mi denuncia?' })
  }), env);
  assert.equal((await consultar()).status, 200);
  assert.equal(api.mock.callCount(), 1);
  const lleno = entorno(200, 200);
  env.CUOTA_CHAT = lleno.namespace;
  const limitada = await consultar();
  assert.equal(limitada.status, 429);
  assert.equal(limitada.headers.get('Retry-After'), '45');
  env.CUOTA_CHAT = { ...e.namespace, get: () => ({ fetch: async () => Response.json(null) }) };
  assert.equal((await consultar()).status, 503);
  env.CUOTA_CHAT.get = () => ({ fetch: async () => { throw Error('daily row write limit'); } });
  assert.equal((await consultar()).status, 503);
  assert.equal(api.mock.callCount(), 1);
});
