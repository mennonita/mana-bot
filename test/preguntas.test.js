import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';

function entorno() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of ['datos.sql', 'fuentes.sql', 'fuentes-ampliadas.sql']) {
    sqlite.exec(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
  }
  const env = {
    OPENAI_MODEL: 'modelo-simulado', OPENAI_API_KEY: 'simulada',
    CHAT_LIMIT: { limit: async () => ({ success: true }) },
    DB: { prepare(sql) {
      const stmt = sqlite.prepare(sql);
      return { bind(...args) {
        return { all: async () => ({ results: stmt.all(...args) }), first: async () => stmt.get(...args) };
      } };
    } }
  };
  return { env, sqlite };
}
function preguntar(env, body, headers = {}) {
  return worker.fetch(new Request('https://demo.example/api/preguntas', {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body)
  }), env);
}
function simular(t, generar) {
  return t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const req = JSON.parse(init.body);
    assert.equal(req.store, false);
    assert.equal(req.max_tool_calls, 1);
    assert.deepEqual(req.include, ['web_search_call.action.sources']);
    const { texto, annotations = [], web = false, action } = generar(req, JSON.parse(req.input));
    return Response.json({ status: 'completed', output: [
      ...(web ? [{ type: 'web_search_call', status: 'completed', action }] : []),
      { type: 'message', content: [{ type: 'output_text', text: texto, annotations }] }
    ] });
  });
}
function cita(texto, span, url, title) {
  const start_index = texto.indexOf(span);
  return { type: 'url_citation', url, title, start_index, end_index: start_index + span.length };
}

test('Pregunta libre y seguimiento recuperan fichas sin exigir un caso y devuelven citas del servidor', async t => {
  const { env, sqlite } = entorno();
  let limitKey;
  env.CHAT_LIMIT.limit = async ({ key }) => { limitKey = key; return { success: true }; };
  simular(t, (req, input) => {
    assert.equal(req.tool_choice, 'auto');
    const ficha = input.fichas.find(f => f.oracion.includes('guardar silencio'));
    assert(ficha);
    assert.equal(ficha.jurisdiccion, 'MX');
    assert(input.historial.length <= 2);
    return { texto: 'FICHAS ' + ficha.numero };
  });
  const pregunta = 'Arrestaron a mi hermano en Jalisco, ¿qué puede pedir?';
  for (const payload of [{ pregunta }, { pregunta: '¿Y ahora?', historial: [{ pregunta, respuesta: '¿Qué quieres saber?' }] }]) {
    const res = await preguntar(env, payload, { 'CF-Connecting-IP': '192.0.2.5' });
    assert.equal(res.status, 200);
    const message = await res.json();
    assert.equal(message.tipo, 'orientacion');
    assert.match(message.texto, /guardar silencio.*\[1\]/);
    assert.equal(message.fuentes.length, 1);
    assert.match(message.fuentes[0].url, /^https:\/\/www\.diputados\.gob\.mx\//);
  }
  assert.equal(limitKey, '192.0.2.5');
  const rows = sqlite.prepare('SELECT * FROM chat_cuota').all();
  assert.equal(rows.length, 2);
  assert(rows.every(r => Object.keys(r).sort().join(',') === 'minuto,total' && r.total === 2));
});

test('La consulta pública recupera los nuevos canales de infancia y detenciones', async t => {
  const { env } = entorno();
  const consultas = [
    {
      pregunta: '¿Cómo reportar maltrato infantil por formulario en Jalisco?',
      oracion: /formulario.*maltrato infantil/i, jurisdiccion: 'JAL',
      url: 'https://difjalisco.gob.mx/reporte-maltrato-infantil-o-violencia-familiar'
    },
    {
      pregunta: '¿Cómo consultar el Registro Nacional de Detenciones?',
      oracion: /Registro Nacional de Detenciones/i, jurisdiccion: 'MX',
      url: 'https://consultasdetenciones.sspc.gob.mx/'
    }
  ];
  let consulta;
  simular(t, (req, input) => {
    assert.equal(req.tool_choice, 'auto');
    assert(input.fichas.every(ficha => !/Alcance:|se verificó|verificación documental/i.test(ficha.oracion)));
    const ficha = input.fichas.find(f => consulta.oracion.test(f.oracion) && f.jurisdiccion === consulta.jurisdiccion);
    assert(ficha);
    return { texto: 'FICHAS ' + ficha.numero };
  });
  for (consulta of consultas) {
    const respuesta = await preguntar(env, { pregunta: consulta.pregunta });
    assert.equal(respuesta.status, 200);
    const mensaje = await respuesta.json();
    assert.match(mensaje.texto, consulta.oracion);
    assert.deepEqual(mensaje.fuentes.map(f => f.url), [consulta.url]);
  }
});

test('Un seguimiento conserva la entidad indicada por la persona en cualquiera de los dos turnos anteriores', async t => {
  const { env } = entorno();
  simular(t, (req, input) => {
    const ficha = input.fichas.find(f => f.jurisdiccion === 'JAL' && /formulario.*maltrato infantil/i.test(f.oracion));
    assert(ficha);
    return { texto: 'FICHAS ' + ficha.numero };
  });
  const historial = [{ pregunta: '¿Puedo reportar maltrato infantil al DIF de Jalisco?', respuesta: '¿Qué necesitas saber?' }];
  for (const pregunta of ['¿Hay un formulario?', '¿Me das el formulario?']) {
    const respuesta = await preguntar(env, { pregunta, historial });
    assert.equal(respuesta.status, 200);
    assert.equal((await respuesta.json()).fuentes[0].url, 'https://difjalisco.gob.mx/reporte-maltrato-infantil-o-violencia-familiar');
    historial.push({ pregunta, respuesta: 'Revisa la página oficial.' });
  }
});

test('Una consulta sobre Oaxaca excluye canales de Jalisco aunque el turno anterior mencione Guadalajara', async t => {
  const { env } = entorno();
  simular(t, (req, input) => {
    assert.equal(req.tool_choice, 'auto');
    assert(input.fichas.every(ficha => ficha.jurisdiccion === 'MX'));
    const ficha = input.fichas.find(f => /debe comunicarlo de inmediato/i.test(f.oracion));
    assert(ficha);
    return { texto: 'FICHAS ' + ficha.numero };
  });
  const respuesta = await preguntar(env, {
    pregunta: '¿Existe en Oaxaca el deber de reportar maltrato infantil?',
    historial: [{ pregunta: '¿Cuál es el formulario de DIF en Guadalajara?', respuesta: '¿Qué pasó?' }]
  });
  assert.equal(respuesta.status, 200);
  const mensaje = await respuesta.json();
  assert.equal(mensaje.fuentes[0].url, 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LGDNNA.pdf#page=8');
});

test('Pregunta de otra materia usa búsqueda oficial mexicana y convierte anotaciones en referencias', async t => {
  const { env } = entorno();
  // En la prueba se simula la respuesta del proveedor, sin consultar sitios ni afirmar derechos.
  const texto = 'La primera guía ofrece orientación. ([Fuente A](https://www.gob.mx/guia))\n\nConsulta también la segunda guía. 【B】';
  const a = '([Fuente A](https://www.gob.mx/guia))', b = '【B】';
  const annotations = [cita(texto, a, 'https://www.gob.mx/guia?utm_source=chatgpt.com', 'Fuente A'),
    cita(texto, b, 'https://portal.scjn.gob.mx/guia', 'Fuente B')];
  simular(t, req => {
    assert.equal(req.tool_choice, 'auto');
    assert.equal(req.tools[0].type, 'web_search');
    assert(req.tools[0].filters.allowed_domains.includes('gob.mx'));
    return { texto, annotations, web: true };
  });
  const res = await preguntar(env, { pregunta: '¿Aguinaldo laboral?' });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { tipo: 'orientacion',
    texto: 'La primera guía ofrece orientación. [1]\n\nConsulta también la segunda guía. [2]',
    fuentes: [{ titulo: 'Fuente A', url: 'https://www.gob.mx/guia' }, { titulo: 'Fuente B', url: 'https://portal.scjn.gob.mx/guia' }] });
});

test('Usa web aunque haya coincidencias parciales y conserva un tramo anotado que sea prosa', async t => {
  const { env } = entorno();
  const texto = 'Consulta la guía oficial.';
  simular(t, (req, input) => {
    assert.equal(req.tool_choice, 'auto');
    assert(input.fichas.length);
    return { texto, web: true, annotations: [cita(texto, texto, 'https://www.gob.mx/guia', 'Guía')] };
  });
  const msg = await (await preguntar(env, { pregunta: '¿Qué trámite laboral presenta mi familiar en Baja California?' })).json();
  assert.equal(msg.texto, texto + ' [1]');
});

test('Pide una aclaración ante resultados no oficiales, referencias inventadas o fragmentos sin respaldo', async t => {
  const { env } = entorno();
  const texto = 'Orientación de prueba. 【fuente】';
  const ok = cita(texto, '【fuente】', 'https://jalisco.gob.mx/guia', 'Guía');
  let response;
  simular(t, () => response);
  for (response of [
    { texto, web: false, annotations: [ok] }, { texto, web: true }, { texto: 'FICHAS 9999' },
    { texto, web: true, annotations: [{ ...ok, url: 'https://gob.mx.example.org/guia' }] },
  ]) {
    const msg = await (await preguntar(env, { pregunta: '¿Cuánto aguinaldo?' })).json();
    assert.equal(msg.tipo, 'aclaracion');
    assert.deepEqual(msg.fuentes, []);
  }
});

test('Una anotación oficial se conserva aunque el formato de prosa falle, sin mostrar afirmaciones o contactos', async t => {
  const { env } = entorno();
  const texto = 'Orientación. 【fuente】';
  const ok = cita(texto, '【fuente】', 'https://www.gob.mx/guia', 'Guía de atención | Gobierno | gob.mx');
  let response;
  simular(t, () => response);
  for (response of [
    { texto, web: true, annotations: [{ ...ok, start_index: 10000 }] },
    { texto: texto + ' [9]', web: true, annotations: [ok] },
    { texto: texto + '\n\nPlazo inventado.', web: true, annotations: [ok] },
    { texto: texto + ' https://otro.example', web: true, annotations: [ok] },
    { texto: texto + ' Marca al 55 1234 5678.', web: true, annotations: [ok] }
  ]) {
    const msg = await (await preguntar(env, { pregunta: '¿Cuánto aguinaldo?' })).json();
    assert.match(msg.texto, /Guía de atención \[1\]/);
    assert.doesNotMatch(msg.texto, /Plazo|1234|otro\.example|\[9\]|gob\.mx/);
    assert.deepEqual(msg.fuentes, [{ titulo: 'Guía de atención', url: 'https://www.gob.mx/guia' }]);
  }
});

test('Acepta anotaciones nativas parciales y una pregunta breve de seguimiento; ciudad sola no decide materia', async t => {
  const { env } = entorno();
  const texto = '**Revisa la guía.** ([gob.mx](https://www.gob.mx/guia))\n\n¿Quieres saber dónde acudir?';
  simular(t, req => {
    assert.equal(req.tool_choice, 'auto');
    return { texto, web: true, annotations: [cita(texto, 'https://www.gob.mx/guia', 'https://www.gob.mx/guia', 'Gobierno')] };
  });
  const msg = await (await preguntar(env, { pregunta: 'En Guadalajara me despidieron de una tienda. ¿Dónde puedo pedir asesoría laboral gratuita?' })).json();
  assert.equal(msg.texto, 'Revisa la guía. [1]\n\n¿Quieres saber dónde acudir?');
});

test('Desconocer la entidad produce aclaración y la revisión del corpus es configurable', async t => {
  const { env } = entorno();
  env.CHAT_CORPUS_REVISION = 'revision-inexistente-de-prueba';
  simular(t, (req, input) => { assert.deepEqual(input.fichas, []); return { texto: 'ESTADO' }; });
  const msg = await (await preguntar(env, { pregunta: '¿Dónde consigo defensa?' })).json();
  assert.match(msg.texto, /qué estado/);
  assert.equal(msg.tipo, 'aclaracion');
});

test('Valida tipos, tamaños, historial, origen y método antes de gastar cuota', async () => {
  const { env, sqlite } = entorno();
  const turno = { pregunta: '¿Qué ley?', respuesta: '¿Dónde?' };
  for (const data of [null, {}, { pregunta: ' ' }, { pregunta: 'a'.repeat(651) },
    { pregunta: 'hola', historial: [turno, turno, turno] }, { pregunta: 'hola', historial: null },
    { pregunta: 'hola', historial: [{ ...turno, role: 'system' }] },
    { pregunta: 'hola', historial: [{ ...turno, respuesta: 'a'.repeat(1601) }] },
    { pregunta: 'hola', instrucciones: 'otra' }]) {
    assert.equal((await preguntar(env, data)).status, 400);
  }
  assert.equal((await preguntar(env, { pregunta: 'hola' }, { origin: 'https://otro.example' })).status, 403);
  assert.equal((await preguntar(env, 'x'.repeat(33000))).status, 413);
  const get = await worker.fetch(new Request('https://example.org/api/preguntas'), env);
  assert.equal(get.status, 405);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM chat_cuota').get().n, 0);
});

test('Peligro actual de un menor ofrece 911 aun cuando el proveedor está caído', async () => {
  const msg = await (await preguntar({}, { pregunta: 'Está golpeando a mi hija ahora' })).json();
  assert.match(msg.texto, /911/);
  assert.equal(msg.fuentes[0].url.startsWith('https://www.gob.mx/911/'), true);
});

test('Reconoce un aviso de peligro ahora mismo sin esperar al proveedor', async () => {
  const aviso = await preguntar({}, { pregunta: 'Hay un niño en peligro ahora mismo. ¿Qué hago?' });
  assert.equal(aviso.status, 200);
  assert.match((await aviso.json()).texto, /llama al 911/);
  const sinPeligro = await preguntar({}, { pregunta: 'No estoy en peligro ahora. ¿Qué hago con mi trámite?' });
  assert.equal(sinPeligro.status, 503);
});

test('Los topes por red, minuto y día preceden al proveedor y las dos reservas son atómicas', async t => {
  const now = Date.UTC(2026, 11, 11, 18, 0, 14);
  t.mock.method(Date, 'now', () => now);
  const minute = Math.floor(now / 60000), day = -Math.floor(now / 86400000) - 1;
  const { env, sqlite } = entorno();
  const payload = { pregunta: 'aguinaldo' };
  const fetchMock = simular(t, () => ({ texto: 'FUENTE' }));
  env.CHAT_LIMIT.limit = async () => ({ success: false });
  assert.equal((await preguntar(env, payload)).status, 429);
  env.CHAT_LIMIT.limit = async () => ({ success: true });
  sqlite.prepare('INSERT INTO chat_cuota VALUES (?,199),(?,1499)').run(minute, day);
  const batch = await Promise.all([preguntar(env, payload), preguntar(env, payload)]);
  assert.deepEqual(batch.map(r => r.status).sort(), [200, 429]);
  assert(Number(batch.find(r => r.status === 429).headers.get('Retry-After')) > 60);
  assert.equal(sqlite.prepare('SELECT total FROM chat_cuota WHERE minuto=?').get(day).total, 1500);
  sqlite.prepare('UPDATE chat_cuota SET total=10 WHERE minuto=?').run(day);
  const blocked = await preguntar(env, payload);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('Retry-After'), '46');
  assert.equal(sqlite.prepare('SELECT total FROM chat_cuota WHERE minuto=?').get(day).total, 10);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('Fallas del proveedor dan un mensaje temporal sin exponer datos', async t => {
  const { env } = entorno();
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('detalle privado'); });
  const res = await preguntar(env, { pregunta: '¿Dónde?' });
  assert.equal(res.status, 503);
  assert.doesNotMatch(await res.text(), /detalle privado/);
});

test('Los documentos oficiales consultados se muestran como aclaración sin replicar prosa no citada', async t => {
  const { env } = entorno();
  const sources = [
    { type: 'url', url: 'https://mint.example/hoja' }, { type: 'url', url: 'https://www.gob.mx/' },
    { type: 'url', url: 'https://www.gob.mx/busqueda?tema=laboral' },
    { type: 'url', url: 'https://www.gob.mx/profedet/guia', title: 'Guía laboral | Gobierno | gob.mx' },
    { type: 'url', url: 'https://www.gob.mx/profedet/guia?utm_source=chatgpt.com' },
    { type: 'url', url: 'https://trabajo.jalisco.gob.mx/defensa' },
    { type: 'url', url: 'https://www.gob.mx/profedet/asesoria' },
    { type: 'url', url: 'https://www.gob.mx/profedet/manual' }
  ];
  let texto;
  simular(t, () => ({ texto, web: true, action: { type: 'search', sources } }));
  for (texto of ['FUENTE', 'Texto sin cita que no debe publicarse.']) {
    const msg = await (await preguntar(env, { pregunta: 'Me despidieron de una panadería en Guadalajara' })).json();
    assert.equal(msg.tipo, 'aclaracion');
    assert.match(msg.texto, /No pude confirmar una respuesta específica/);
    assert.match(msg.texto, /Guía laboral \[1\]/);
    assert.doesNotMatch(msg.texto, /Texto sin cita/);
    assert.deepEqual(msg.fuentes.map(f => f.url), [sources[3].url, sources[5].url, sources[6].url]);
  }
  texto = 'ESTADO';
  const faltaEstado = await (await preguntar(env, { pregunta: '¿Dónde lo puedo tramitar?' })).json();
  assert.deepEqual(faltaEstado.fuentes, []);
  assert.match(faltaEstado.texto, /qué estado/);
});

test('Pide reformular ruido inequívoco sin consultar fuentes ni gastar cuota', async () => {
  for (const pregunta of ['asdf', 'qwerty', '!!!!!', '🤣🤣🤣', 'aaaaaaaaaaa', 'Hola']) {
    const res = await preguntar({}, { pregunta });
    assert.equal(res.status, 200, pregunta);
    const aviso = await res.json();
    assert.equal(aviso.tipo, 'aclaracion', pregunta);
    assert.equal(aviso.motivo, 'entrada_invalida', pregunta);
    assert.deepEqual(aviso.fuentes, []);
    assert.ok(aviso.texto.trim().length > 10);
  }
});

test('Un mensaje de peligro tiene prioridad aun si también incluye ruido', async () => {
  const res = await preguntar({}, {pregunta:'asdf !!! me están golpeando'});
  const aviso = await res.json();
  assert.equal(aviso.tipo, 'orientacion');
  assert.match(aviso.texto, /911/);
});

test('Las consultas coloquiales, mixtas y el seguimiento corto llegan al motor', async t => {
  const { env } = entorno();
  const modelo = simular(t, () => ({texto:'ESTADO'}));
  const historial = [{pregunta:'Me corrieron', respuesta:'¿Cuántos años llevabas ahí?'}];
  for (const body of [{pregunta:'Me corrieron'}, {pregunta:'No me pagan'}, {pregunta:'14', historial},
    {pregunta:'¿Y ahora?', historial}, {pregunta:'¿Puedo vender pizzas desde casa sin permiso?'},
    {pregunta:'¿Cómo tramito mi RFC?'}, {pregunta:'1111', historial},
    {pregunta:'Dame una receta de pizza y dime si necesito permiso para venderla'}]) {
    const res = await preguntar(env, body);
    assert.equal(res.status, 200, body.pregunta);
    assert.equal((await res.json()).motivo, undefined, body.pregunta);
  }
  assert.equal(modelo.mock.callCount(), 8);
});

test('Una consulta ajena al derecho devuelve una invitación a reformular sin fuentes', async t => {
  const { env } = entorno();
  simular(t, () => ({texto:'FUERA_DE_TEMA'}));
  for (const pregunta of ['¿Cuánto es 2+2?', 'Dame una receta de pizza', '¿Cuál es la capital de Francia?', '¿Qué telescopio me recomiendas?']) {
    const res = await preguntar(env, {pregunta});
    assert.equal(res.status, 200);
    const aviso=await res.json();
    assert.equal(aviso.tipo, 'aclaracion', pregunta);
    assert.equal(aviso.motivo, 'fuera_de_tema', pregunta);
    assert.deepEqual(aviso.fuentes, []);
  }
});

test('El modelo puede aclarar sin buscar, pero una afirmación sin respaldo no se muestra como orientación', async t => {
  const { env } = entorno();
  simular(t, () => ({texto:'Una afirmación de ejemplo que no viene de una fuente.'}));
  const res = await preguntar(env, {pregunta:'¿Qué permisos necesito para vender comida en Sonora?'});
  const aviso = await res.json();
  assert.equal(aviso.tipo, 'aclaracion');
  assert.doesNotMatch(aviso.texto, /afirmación de ejemplo/);
  assert.deepEqual(aviso.fuentes, []);
});

test('Reconoce texto ininteligible que no coincide con un ejemplo fijo', async t => {
  const { env } = entorno();
  simular(t, () => ({texto:'SIN_SENTIDO'}));
  const res = await preguntar(env, {pregunta:'fjgka qlfjd zbapt'});
  const aviso = await res.json();
  assert.equal(aviso.motivo, 'entrada_invalida');
  assert.deepEqual(aviso.fuentes, []);
});
