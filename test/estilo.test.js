import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index.js';
import { ESTILO_HUMANIZER, formatearRespuesta } from '../src/estilo.js';

const css = readFileSync(new URL('../public/estilos.css', import.meta.url), 'utf8');
function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../datos.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../fuentes.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../fuentes-ampliadas.sql', import.meta.url), 'utf8'));
  return { prepare(sql) {
    const statement = db.prepare(sql);
    return { bind(...values) {
      return { first: async () => statement.get(...values), run: async () => statement.run(...values), all: async () => ({ results: statement.all(...values) }) };
    } };
  } };
}


test('La guía pide español neutral y conserva matices legales, citas y referencias', () => {
  assert.match(ESTILO_HUMANIZER, /español de México/);
  assert.match(ESTILO_HUMANIZER, /salvedades jurídicas/);
  assert.match(ESTILO_HUMANIZER, /citas textuales/);
  assert.match(ESTILO_HUMANIZER, /referencias/);
});

test('Divide una respuesta extensa en bloques breves y conserva cada carácter de contenido', () => {
  const input = 'La fiscalía recibe denuncias por hechos de corrupción. La autoridad debe revisar la información presentada. La persona denunciante puede pedir orientación. La fiscalía analiza cada reporte conforme a sus atribuciones.';
  const formatted = formatearRespuesta(input);
  assert.equal(formatted.split(/\n\n/).length, 2);
  assert.equal(formatted.replace(/\n\n/g, ' '), input);
});

test('No corta citas, porcentajes decimales, URL ni abreviaturas', () => {
  const input = 'El valor aplicable es 2.5 por ciento. La solicitud se presenta ante la autoridad, por ejemplo, en https://ejemplo.gob.mx/art.5. La respuesta depende del caso.';
  const formatted = formatearRespuesta(input);
  assert.equal(formatted.replace(/\n\n/g, ' '), input);
  assert.match(formatted, /2\.5 por ciento/);
  assert.match(formatted, /https:\/\/ejemplo\.gob\.mx\/art\.5/);
  assert.match(formatted, /por ejemplo/);
});

test('Mantiene junto a su cita final un párrafo que funciona como una sola unidad de evidencia', () => {
  const input = [
    'La autoridad revisa cada solicitud y valora las circunstancias que expone la persona antes de determinar qué orientación corresponde.',
    'La respuesta depende de las atribuciones de la institución y de la información que se haya podido verificar en las fuentes oficiales disponibles.',
    'La persona puede consultar el portal citado para conocer los requisitos aplicables y confirmar si su situación concreta está dentro de ese servicio.',
    '[1]'
  ].join(' ');
  assert(input.length > 420);
  assert.equal(formatearRespuesta(input), input);
});

test('Conserva una cita textual completa y mantiene sus referencias junto al pasaje', () => {
  const quotation = '«La persona imputada tiene derecho a guardar silencio. La autoridad debe informar el motivo.»';
  const input = quotation + ' [1]. La norma consultada explica ese derecho. [2]. La autoridad aplica las reglas del procedimiento.';
  const formatted = formatearRespuesta(input);
  const blocks = formatted.split(/\n\n/);
  assert.equal(blocks[0], quotation + ' [1].');
  assert.match(blocks[1], /La norma consultada explica ese derecho\. \[2\]\./);
  assert.equal(formatted.replace(/\n\n/g, ' '), input);
});

test('Respeta los párrafos de origen y devuelve intacto el texto corto', () => {
  const input = 'Primera fuente. Segunda oración.\n\nPasaje distinto. Conserva su párrafo.';
  assert.equal(formatearRespuesta(input), input);
  assert.equal(formatearRespuesta(''), '');
  assert.equal(formatearRespuesta(null), null);
});

test('El chat separa párrafos y mantiene el ajuste de texto en móvil', () => {
  assert.match(css, /\.chat-answer\s*\{[^}]*overflow-wrap:\s*anywhere/s);
  assert.match(css, /\.chat-answer\s+p\s*\+\s*p\s*\{[^}]*margin-top/s);
  assert.match(css, /@media\s*\(max-width:\s*760px\)[\s\S]*?\.chat-answer\s+p/);
  assert.match(css, /#result\s*\{[^}]*white-space:\s*pre-line/s);
});

test('La explicación acepta cantidades exactas de la fuente y rechaza cifras inventadas o contactos', async t => {
  let generated;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'completed', output: [
    { type: 'message', content: [{ type: 'output_text', text: generated }] }
  ] }));

  async function explain(text) {
    generated = text;
    return worker.fetch(new Request('https://demo.example/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ caseId: 'violencia' })
    }), {
      OPENAI_MODEL: 'modelo-de-prueba',
      OPENAI_API_KEY: 'simulacion-local',
      DB: database()
    });
  }

  assert.equal((await explain('La red ofrece atención las 24 horas.')).status, 200);
  assert.equal((await explain('La red ofrece atención durante 48 horas.')).status, 503);
  assert.equal((await explain('La red ofrece atención durante 4 horas.')).status, 503);
  assert.equal((await explain('La red ofrece atención las 24 horas. Llama al 911.')).status, 503);
  assert.equal((await explain('La red ofrece atención las 24 horas. Llama al 33 3668 1880.')).status, 503);
});
