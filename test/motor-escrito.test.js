import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { exportarEscrito } from '../public/escrito/crear/motor.js';

const bloques = [
  { tipo: 'titulo', texto: 'Solicitud de información' },
  { tipo: 'aviso', texto: 'Muestra ficticia · Maña Bot' },
  { tipo: 'normal', texto: 'Atención: “¿Cómo continúa mi trámite?”\nConserva <etiqueta> y A & B.' },
  { tipo: 'normal', texto: 'ÁÉÍÓÚñü'.repeat(229) },
  ...Array.from({length:16}, (_,i) => ({tipo:'normal',texto:('Párrafo ' + i + ' de seguimiento. ').repeat(12)}))
];

test('Word contiene texto editable, título y saltos; las etiquetas del usuario se escapan', async () => {
  const blob = await exportarEscrito('docx', bloques);
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  const zip = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  assert(zip['[Content_Types].xml'] && zip['word/styles.xml'] && zip['word/document.xml']);
  const xml = strFromU8(zip['word/document.xml']);
  assert.match(xml, /w:pStyle w:val="Title"/);
  assert.match(xml, /&lt;etiqueta&gt; y A &amp; B\./);
  assert.match(xml, /<w:br\b/);
  for (const b of bloques.slice(3)) assert(xml.includes(b.texto));
  assert(!xml.includes('<etiqueta>') && !xml.includes('w:drawing'));
});
test('PDF produce varias páginas de texto, fuente incrustada y mapeo Unicode', async () => {
  const blob = await exportarEscrito('pdf', bloques);
  assert.equal(blob.type, 'application/pdf');
  const datos = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  assert(datos.startsWith('%PDF-') && datos.includes('%%EOF'));
  assert((datos.match(/\/Type\s*\/Page\b/g) || []).length >= 2);
  assert.match(datos,/\/FontFile2\b/);
  assert.match(datos,/\/ToUnicode\b/);
});
test('El exportador rechaza estructuras y caracteres inválidos antes de crear archivos', async () => {
  await assert.rejects(exportarEscrito('otro', bloques),/Word o PDF/);
  await assert.rejects(exportarEscrito('pdf', [{tipo:'__proto__',texto:'a'}]),/contenido/);
  await assert.rejects(exportarEscrito('docx', [{tipo:'normal',texto:'Prueba\u0000'}]),/carácter de control/);
});
