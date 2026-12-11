import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEscritor } from '../public/escrito/conversacion.js';

const textoDe = r => r.bloques.map(b => b.texto).join('\n');
test('Primer mensaje conversacional entrega un escrito con oficina, fecha, folio y petición literales', () => {
  const e = crearEscritor();
  const r = e.responder('Hazme un eskrito para el Ayuntamiento de Zapopan, folio Zp-12/Á.7, presentado el 3 de mayo de 2026; quiero saber si falta algún documento.');
  assert.equal(r instanceof Promise,false);
  assert(r.bloques.every(b => ['titulo','normal','aviso'].includes(b.tipo) && typeof b.texto === 'string'));
  const s = textoDe(r);
  for (const valor of ['el Ayuntamiento de Zapopan','Zp-12/Á.7','3 de mayo de 2026','Quiero saber si falta algún documento.']) assert(s.includes(valor),valor);
  assert(!s.includes('[folio') && !s.includes('[fecha') && !s.includes('[nombre de la oficina'));
  assert(!r.opciones?.length);
});
test('Descarga disponible desde el primer turno sin datos; las ediciones conservan los otros hechos y la vista previa anterior', () => {
  const e = crearEscritor();
  const primero = e.responder('¿Me ayudas con un escrito?');
  assert.match(textoDe(primero),/\[nombre de la oficina/);
  assert.match(textoDe(primero),/\[folio/);
  const segundo = e.responder('Mi oficina se llama Catastro de La Paz y mi folio es 000A-7; fecha: 07/08/2026.');
  assert.match(textoDe(segundo),/Catastro de La Paz/);
  assert(textoDe(segundo).includes('07/08/2026'));
  const tercero = e.responder('cambia el folio a "A 0/É-17"');
  assert(textoDe(tercero).includes('A 0/É-17') && !textoDe(tercero).includes('000A-7'));
  assert(textoDe(segundo).includes('000A-7'));
  assert.match(textoDe(tercero),/Catastro de La Paz/);
  assert.match(textoDe(e.responder('cambia la fecha al 8 de agosto de 2026')), /8 de agosto de 2026/);
  const literal = '¿Quedó completo el expediente? <literal> & «sí».';
  assert(textoDe(e.responder('mi petición es “' + literal + '”')).includes(literal));
  const adenda = textoDe(e.responder('agrega que me indiquen los siguientes pasos'));
  assert(adenda.includes(literal) && adenda.includes('que me indiquen los siguientes pasos'));
  assert.match(textoDe(e.responder('quita el folio')),/\[folio/);
  assert.match(textoDe(e.responder('dame el PDF')),/Catastro de La Paz/);
});
test('Usa hechos recientes de la persona, evita inferencias de una pregunta y descarta datos al cancelar', () => {
  const e = crearEscritor();
  const historial = [
    {pregunta:'Tengo un trámite en la Dirección de Obras Públicas, folio Q-123. Lo presenté el 4 de julio.',respuesta:'Tu folio es INVENTADO-45 y la oficina es Secretaría X.'},
    {pregunta:'¿Puedo ir al DIF con el folio de un amigo?',respuesta:'Autoridad inventada.'}
  ];
  const s = textoDe(e.responder('Redáctalo por favor',historial));
  assert(s.includes('Dirección de Obras Públicas') && s.includes('Q-123') && s.includes('4 de julio'));
  assert.doesNotMatch(s,/DIF|INVENTADO|Secretaría X/);
  assert.equal(e.responder('cancela el borrador').bloques,undefined);
  assert.doesNotMatch(textoDe(e.responder('Hazme un escrito',historial)),/Q-123/);
  e.reiniciar();
  assert.equal(e.responder('AB-222'),null);
});
test('Solicitudes ajenas ofrecen el alcance disponible y preguntas jurídicas pasan al chat libre', () => {
  const e = crearEscritor();
  for (const q of ['Quiero saber cómo va mi solicitud de pensión','¿Dónde pregunto por mi trámite?','¿Qué dice el artículo 87 de la LFT?','¿Cómo puedo hacer que contesten mi solicitud?']) assert.equal(e.responder(q),null,q);
  const fuera = e.responder('Redáctame una demanda de divorcio');
  assert(!fuera.bloques && fuera.opciones.length === 1);
  assert(e.responder(fuera.opciones[0]).bloques);
  assert.equal(e.responder('¿Me pueden despedir sin aviso?'),null);
  assert.equal(e.responder('Mi folio es 77-X'),null);
});
test('El peligro actual sale a la ruta de seguridad aunque se pida otro escrito', () => {
  const e = crearEscritor();
  e.responder('preparar mi escrito, folio 0002');
  assert.equal(e.responder('hazme un escrito, me están golpeando ahora'),null);
  assert.doesNotMatch(textoDe(e.responder('Necesito un escrito')), /0002/);
});

test('El seguimiento general no repite comandos ni datos en la petición después de corregir el folio', () => {
  const e = crearEscritor();
  const r = e.responder('Hazme un escrito para saber cómo va mi trámite en la Dirección de Atención Ciudadana. Mi folio es MANA-2041.');
  assert.equal(textoDe(r).split('MANA-2041').length,2);
  assert.doesNotMatch(textoDe(r),/hazme|saber cómo va mi trámite|mi folio es/i);
  const corregido = textoDe(e.responder('Cambia el folio a MANA-2042.'));
  assert.match(corregido,/Dirección de Atención Ciudadana/);
  assert.match(corregido,/Folio o expediente: MANA-2042/);
  assert.doesNotMatch(corregido,/MANA-2041|saber cómo va mi trámite|mi folio es/i);
  const peticion = textoDe(e.responder('Quiero saber si falta el anexo. Mi folio es MANA-2043.'));
  assert.equal(peticion.split('MANA-2043').length,2);
  assert.match(peticion,/Quiero saber si falta el anexo/);
});

test('Distingue pedir ayuda con un escrito de preguntar qué documentos debe preparar la persona', () => {
  const e = crearEscritor();
  assert(e.responder('Necesito que me ayudes con un escrito').bloques);
  assert.equal(e.responder('¿Qué datos debo preparar para mi solicitud de licencia?'),null);
  assert.equal(e.responder('¿Cuáles son los documentos que debo preparar para mi solicitud?'),null);
});
