import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { construirBloques, ejemploFicticio, validarDatos } from '../public/escrito/crear/formulario.js';

const page = readFileSync(new URL('../public/escrito/crear/index.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../public/escrito/crear/formulario.js', import.meta.url), 'utf8');

function validInput(overrides = {}) {
  return {
    oficina: 'Oficina ficticia de seguimiento',
    entidad: 'Jalisco',
    municipio: '',
    folio: 'DEMO-JAL-2026-0042',
    fecha: '2026-12-03',
    solicitud: 'Solicito información sobre el estado actual del trámite.',
    ...overrides
  };
}

test('El ejemplo de Jalisco carga datos válidos y ficticios', () => {
  const result = validarDatos(ejemploFicticio(), '2026-12-11');
  assert.equal(result.valido, true);
  assert.equal(result.datos.entidad, 'Jalisco');
  assert.match(result.datos.folio, /^DEMO-/);
  assert.match(result.datos.oficina, /ficticia/i);
});

test('La validación exige texto con contenido y una fecha de calendario existente', () => {
  for (const [field, value] of [
    ['oficina', '   '], ['folio', '  '], ['solicitud', '          '],
    ['fecha', '2026-02-30'], ['fecha', '2026-12-12'], ['entidad', 'Inventada']
  ]) {
    const result = validarDatos(validInput({ [field]: value }), '2026-12-11');
    assert.equal(result.valido, false, field + ' debe rechazarse');
    assert.ok(result.errores[field]);
  }
  assert.equal(validarDatos(validInput(), '2026-12-11').valido, true);
});

test('Límites y opciones del municipio se validan sin impedir nombres con acentos', () => {
  assert.equal(validarDatos(validInput({ oficina: 'Órgano de Atención' }), '2026-12-11').valido, true);
  assert.ok(validarDatos(validInput({ municipio: 'x'.repeat(101) }), '2026-12-11').errores.municipio);
  assert.ok(validarDatos(validInput({ solicitud: 'Corto' }), '2026-12-11').errores.solicitud);
});

test('El borrador conserva literalmente ampersands, ángulos y acentos como texto', () => {
  const unsafe = '<script>alert("x")</script> & Jalisco · Gestión “Año”';
  const result = validarDatos(validInput({
    oficina: 'Área <Norte> & Atención',
    folio: 'REF<&>-Á42',
    solicitud: 'Solicito revisar ' + unsafe
  }), '2026-12-11');
  assert.equal(result.valido, true);
  const blocks = construirBloques(result.datos);
  assert(blocks.every(block => ['titulo', 'aviso', 'normal'].includes(block.tipo)));
  assert(blocks.some(block => block.texto.includes(unsafe)));
  assert(blocks.some(block => block.texto.includes('Área <Norte> & Atención')));
});

test('La página no ofrece un envío GET, y el renderizado no interpreta HTML', () => {
  assert.match(page, /form-action 'none'/);
  assert.match(page, /connect-src 'none'/);
  assert.doesNotMatch(page, /<form\b[^>]*\baction\s*=/iu);
  assert.doesNotMatch(page, /<(?:input|select|textarea)\b[^>]*\bname\s*=/iu);
  for (const button of page.matchAll(/<button\b([^>]*)>/giu)) assert.match(button[1], /\btype="button"/iu);
  assert.match(script, /element\.textContent\s*=\s*bloque\.texto/u);
  assert.doesNotMatch(script, /\.innerHTML\b|insertAdjacentHTML|document\.write/iu);
  assert.doesNotMatch(script, /\b(?:fetch|sendBeacon|localStorage|sessionStorage)\s*\(/u);
  assert.match(script, /await import\('\.\/motor\.js'\)/u);
});
