import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pagina = ruta => readFileSync(new URL('../public/' + ruta, import.meta.url), 'utf8');

test('La portada abre el chat sobre el mismo documento y evita almacenar la pregunta para navegar', () => {
  const html = pagina('index.html');
  const controlador = pagina('edicion/portada.js');
  assert.match(html, /<dialog id="panel-consulta" aria-labelledby="titulo-consulta">/);
  assert.match(html, /<form id="question-composer">/);
  assert.match(controlador, /dialogoInicio\.showModal\(\)/);
  assert.match(controlador, /formularioChat\.requestSubmit\(\)/);
  assert.doesNotMatch(controlador, /sessionStorage|localStorage|location\.assign/);
  for (const campo of html.matchAll(/<textarea\b[^>]*>/g)) assert.doesNotMatch(campo[0], /\bname=/);
});

test('Los enlaces anteriores de aportes y escritos conservan sus destinos específicos', () => {
  for (const [ruta, destino] of [['escrito/index.html', '/escritos/'], ['escrito/crear/index.html', '/escritos/'], ['aportar/index.html', '/participa/']]) {
    const html = pagina(ruta);
    assert.doesNotMatch(html, /<(?:form|select|input|textarea)\b/i);
    assert.ok(html.includes(destino));
  }
});

test('La consulta empieza sin respuestas y las sugerencias son preguntas que se envían al chat', () => {
  const html = pagina('consulta/index.html');
  assert.match(html, /<section\b(?=[^>]*\bid="conversation")(?=[^>]*\bhidden\b)[^>]*>/);
  assert.doesNotMatch(html, /\bdata-case=|\bid="explain"|\bid="(?:detencion|cobro|violencia)"/);
  const sugerencias = [...html.matchAll(/<button\b[^>]*\bdata-question\b[^>]*>([\s\S]*?)<\/button>/g)]
    .map(coincidencia => coincidencia[1].replace(/<[^>]*>/g, '').trim());
  assert.ok(sugerencias.length);
  for (const pregunta of sugerencias) assert.match(pregunta, /^¿.+\?$/u);
  assert.ok(html.indexOf('id="send-question"') < html.indexOf('data-question'));
});
