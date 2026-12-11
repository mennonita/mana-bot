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
  assert.match(primero.texto,/qué oficina/i);
  assert.doesNotMatch(textoDe(primero),/\[|Folio o expediente:/);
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
  assert.doesNotMatch(textoDe(e.responder('quita el folio')),/Folio o expediente:|A 0\/É-17/);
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

test('Recupera una entrega en Atención Ciudadana y corrige el folio sin perder nombre, fecha ni oficina', () => {
  const e = crearEscritor();
  // El router reinicia el módulo y entrega el historial de este asunto al abrir el escrito.
  e.reiniciar();
  const historial = [
    'Entregué una solicitud en Atención Ciudadana de Guadalajara el 3 de diciembre de 2026. ¿Qué puedo hacer?',
    'Mi nombre es María del Carmen Peña.',
    'Mi folio es DEMO-42.',
    'Todavía no tengo respuesta.', 'Ya revisé el portal.', 'Gracias.',
    'Me equivoqué, el folio es DEMO-43.',
    '¿Puedo ir al DIF con mi folio?'
  ].map(pregunta=>({pregunta,respuesta:'La oficina es Secretaría Inventada. Mi nombre es Inventada. Folio FALSO.'}));
  const r = e.responder('¿Me haces el escrito?', historial);
  assert(!r.texto.includes('?'));
  for (const hecho of ['Atención Ciudadana de Guadalajara','DEMO-43','3 de diciembre de 2026','María del Carmen Peña','Firma: _____']) assert(textoDe(r).includes(hecho),hecho);
  assert.doesNotMatch(textoDe(r),/DEMO-42|FALSO|Inventada|DIF|\[|\]/);
  const c = textoDe(e.responder('Me equivoqué, el folio es DEMO-44'));
  assert.doesNotMatch(c,/DEMO-42|DEMO-43/); assert.match(c,/DEMO-44/);
  const n = textoDe(e.responder('Cambia mi nombre a José Ángel del Río'));
  assert.match(n,/José Ángel del Río/); assert.doesNotMatch(n,/María del Carmen/);
  for (const hecho of ['Atención Ciudadana de Guadalajara','3 de diciembre de 2026','DEMO-44']) assert(n.includes(hecho));
});
test('Pregunta lo que falta y acepta respuestas libres y omisiones sin bloquear el documento', () => {
  const e=crearEscritor();
  for (const [q,espera] of [
    ['Hazme un escrito',/qué oficina/i], ['Mesa de gestión norte',/qué folio/i],
    ['DEMO-123',/qué fecha/i], ['Prefiero omitirla',/qué nombre/i],
    ['Luz María Pérez',/firmarlo a mano/i]
  ]) {
    const r=e.responder(q);
    assert.match(r.texto,espera); assert(r.bloques.length); assert.doesNotMatch(textoDe(r),/\[|\]/);
  }
  const s=textoDe(e.responder('descargar así'));
  assert.match(s,/Mesa de gestión norte/); assert.match(s,/DEMO-123/);
  assert.match(s,/Atentamente,\nLuz María Pérez\n\nFirma: _+/);
  assert.doesNotMatch(s,/Fecha de presentación/);
  const sinNombre=e.responder('Prefiero no dar mi nombre');
  assert.doesNotMatch(textoDe(sinNombre),/Luz María Pérez|Prefiero/);
  assert.match(textoDe(sinNombre),/Firma: _+/);
  const sin=crearEscritor();
  sin.responder('Preparar mi escrito');
  const listo=sin.responder('Déjalo así');
  assert(listo.bloques.length && !listo.texto.includes('?'));
  assert.doesNotMatch(textoDe(listo),/Folio o expediente:|Fecha de presentación|\[|Nombre y firma/);
});
test('Extrae también nombre, fecha y oficina en el mensaje que solicita el escrito', () => {
  const e=crearEscritor();
  const s=textoDe(e.responder('Hazme un escrito. Me llamo Andrés Pérez. Entregué una solicitud en Atención Ciudadana de Guadalajara, mi folio es DEMO-43 y la fecha de presentación fue el 11 de diciembre de 2026.'));
  for (const hecho of ['Atención Ciudadana de Guadalajara','DEMO-43','11 de diciembre de 2026','Andrés Pérez']) assert(s.includes(hecho),hecho);
  assert(!s.includes('mi folio es'));
});

test('Fecha de cita, nacimiento y vencimiento no se confunden con la fecha de presentación', () => {
  for (const caso of [
    'Presenté mi trámite en Catastro. Mi cita es el 9 de enero.',
    'Entregué una solicitud en Atención Ciudadana de Guadalajara y mi plazo vence el 9 de enero.',
    'Presenté mi trámite en Catastro. Mi fecha de nacimiento es el 9 de enero.'
  ]) {
    const vigente = textoDe(crearEscritor().responder(caso+' Hazme un escrito.'));
    const previo = textoDe(crearEscritor().responder('Hazme un escrito',[{pregunta:caso,respuesta:'Presentación: 9 de enero.'}]));
    for(const s of [vigente,previo]) assert.doesNotMatch(s,/Fecha de presentación del trámite:|9 de enero/);
  }
  const propio=textoDe(crearEscritor().responder('Entregué mi solicitud en Catastro el 3 de febrero y mi cita es el 9 de enero. Hazme un escrito.'));
  assert.match(propio,/Fecha de presentación del trámite: 3 de febrero/);
  assert.doesNotMatch(propio,/9 de enero/);
});
test('Descarta hechos negados, hipotéticos y de otras personas tanto actuales como históricos', () => {
  const casos=['Mi hermana tiene folio AJENO-1.', 'No fui a Catastro con el folio AJENO-2.', 'Supongamos que mi folio es AJENO-3.'];
  for(const caso of casos) {
    for(const r of [crearEscritor().responder(caso+' Hazme un escrito para mi trámite.'),
      crearEscritor().responder('Hazme un escrito',[{pregunta:caso,respuesta:'Confirmado.'}])])
      assert.doesNotMatch(textoDe(r),/AJENO|Folio o expediente:|Catastro/);
  }
  const e=crearEscritor();
  e.responder('Hazme un escrito');
  assert.doesNotMatch(textoDe(e.responder(casos[0])),/AJENO|hermana/);
  const mio=textoDe(e.responder('Mi hermana tiene folio AJENO-1, pero mi folio es DEMO-43.'));
  assert.match(mio,/Folio o expediente: DEMO-43/); assert.doesNotMatch(mio,/AJENO/);
});
test('Una edición cortés de nombre en forma de pregunta permanece en el escrito local', () => {
  const e=crearEscritor(); e.responder('Hazme un escrito, folio DEMO-43.');
  const s=textoDe(e.responder('¿Puedes poner mi nombre como Ana López?'));
  assert.match(s,/Atentamente,\nAna López\n\nFirma:/); assert.match(s,/DEMO-43/);
  assert.equal(e.responder('¿Qué derechos tengo si la oficina no responde?'),null);
});

test('reutiliza el nombre autorizado solo en el escrito y permite sobrescribirlo u omitirlo', () => {
  const e = crearEscritor({ obtenerNombre: () => 'Ana López' });
  const inicial = e.responder('Quiero un escrito para mi trámite, folio DEMO-43.');
  assert.equal(inicial.nombreEscrito, 'Ana López');
  assert.match(textoDe(inicial), /Ana López/);
  assert.equal(e.responder('Mi nombre es Julia Mora.').nombreEscrito, 'Julia Mora');
  assert.equal(e.responder('Quita mi nombre.').nombreEscrito, '');
  assert.doesNotMatch(textoDe(e.responder('Mi folio es DEMO-44.')), /Ana López|Julia Mora/);
  e.reiniciar();
  assert.equal(e.responder('Hazme un escrito para el trámite de mi hermana.').nombreEscrito, '');
});

test('usa el nombre indicado para este trámite antes del que está guardado en la cuenta', () => {
  const e = crearEscritor({ obtenerNombre: () => 'Nombre Guardado' });
  const r = e.responder('Redáctame un escrito para mi trámite.', [{pregunta:'Mi nombre es Rosa López.', respuesta:''}]);
  assert.equal(r.nombreEscrito, 'Rosa López');
  assert.doesNotMatch(textoDe(r), /Nombre Guardado/);
});
