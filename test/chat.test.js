import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const env = {
  OPENAI_MODEL: 'modelo-de-prueba',
  OPENAI_API_KEY: 'simulacion-local',
  CHAT_LIMIT: { limit: async () => ({ success: true }) }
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
    assert.deepEqual(await response.json(), { text: 'Texto simulado.' });
  }
  assert.equal(new Set(facts).size, 3);
});

test('Reporta el límite de solicitudes y los errores de la API', async t => {
  const blocked = { ...env, CHAT_LIMIT: { limit: async () => ({ success: false }) } };
  const request = { caseId: 'violencia' };
  assert.equal((await chat(request, blocked)).status, 429);
  t.mock.method(globalThis, 'fetch', async () => Response.error());
  assert.equal((await chat(request)).status, 503);
});
