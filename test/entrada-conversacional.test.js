import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pagina = ruta => readFileSync(new URL('../public/' + ruta, import.meta.url), 'utf8');

test('La portada ofrece una sola pregunta y la transfiere a Consultar sin ponerla en la URL', () => {
  const html = pagina('index.html');
  assert.match(html, /<form\b[^>]*action="\/consulta\/"/);
  const textarea = html.match(/<textarea\b[^>]*>/g);
  assert.equal(textarea?.length, 1);
  assert.match(textarea[0], /id="question-input"/);
  assert.doesNotMatch(textarea[0], /\bname=/);
  assert.doesNotMatch(html, /<(?:select|input)\b/i);
  assert.match(pagina('edicion/portada.js'), /sessionStorage\.setItem\('mana-pregunta-entrada'/);
  assert.match(pagina('consulta/entrada.js'), /sessionStorage\.removeItem\('mana-pregunta-entrada'/);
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
