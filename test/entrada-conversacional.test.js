import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pagina = ruta => readFileSync(new URL('../public/' + ruta, import.meta.url), 'utf8');

test('La entrada pública ofrece el chat sin campos de captura adicionales', () => {
  const html = pagina('index.html');
  assert.match(html, /<textarea\b[^>]*id="question-input"/);
  assert.doesNotMatch(html, /<(?:form|select)\b/i);
  assert.doesNotMatch(html, /<input\b[^>]*type="(?:text|date|email|tel)"\b/i);
});

test('Los enlaces anteriores de aportes y escritos llevan al chat sin pedir datos', () => {
  for (const [ruta, modo] of [['escrito/index.html', 'escrito'], ['escrito/crear/index.html', 'escrito'], ['aportar/index.html', 'aportar']]) {
    const html = pagina(ruta);
    assert.doesNotMatch(html, /<(?:form|select|input|textarea)\b/i);
    assert.ok(html.includes('#' + modo));
  }
});

test('La portada empieza sin respuestas y las sugerencias son preguntas que se envían al chat', () => {
  const html = pagina('index.html');
  assert.match(html, /<section\b(?=[^>]*\bid="conversation")(?=[^>]*\bhidden\b)[^>]*>/);
  assert.doesNotMatch(html, /\bdata-case=|\bid="explain"|\bid="(?:detencion|cobro|violencia)"/);
  const sugerencias = [...html.matchAll(/<button\b[^>]*\bdata-question\b[^>]*>([\s\S]*?)<\/button>/g)]
    .map(coincidencia => coincidencia[1].replace(/<[^>]*>/g, '').trim());
  assert.ok(sugerencias.length);
  for (const pregunta of sugerencias) assert.match(pregunta, /^¿.+\?$/u);
  assert.ok(html.indexOf('id="send-question"') < html.indexOf('data-question'));
});
