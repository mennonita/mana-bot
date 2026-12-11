import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAportes } from '../public/aportar/conversacion.js';

const FOLIO = '123e4567-e89b-42d3-a456-426614174000';

function crearMock(respuestas = []) {
  const llamadas = [];
  const fetchImpl = async (url, init) => {
    llamadas.push({ url, init, body: JSON.parse(init.body) });
    const siguiente = respuestas.shift();
    if (siguiente instanceof Error) throw siguiente;
    return siguiente || { ok: true, status: 201 };
  };
  return { llamadas, fetchImpl };
}

test('acepta varios hechos conversacionales y requiere consentimiento antes del POST', async () => {
  const mock = crearMock();
  const aportes = crearAportes({ fetchImpl: mock.fetchImpl, crearFolio: () => FOLIO });

  assert.equal(await aportes.responder('¿Qué hago si no contestan mi denuncia?'), null);
  assert.equal(await aportes.responder('Hola'), null);

  const confirmacion = await aportes.responder(
    'Quiero compartir una maña en Jalisco, de materia laboral; no contestan y propongo consultar el procedimiento oficial.'
  );
  assert.match(confirmacion.texto, /Entidad o ámbito: Jalisco/u);
  assert.match(confirmacion.texto, /Materia: Laboral/u);
  assert.match(confirmacion.texto, /Traba: Trámite sin respuesta/u);
  assert.match(confirmacion.texto, /Opción a investigar: Consultar el procedimiento oficial/u);
  assert.equal(mock.llamadas.length, 0);

  const resultado = await aportes.responder('Sí, enviar mi aporte');
  assert.match(resultado.texto, new RegExp(FOLIO));
  assert.equal(mock.llamadas.length, 1);
  assert.equal(mock.llamadas[0].url, '/api/aportes');
  assert.deepEqual(Object.keys(mock.llamadas[0].body).sort(), ['alternativa', 'barrera', 'estado', 'folio', 'materia']);
  assert.deepEqual(mock.llamadas[0].body, {
    estado: 'Jalisco',
    materia: 'Laboral',
    barrera: 'Trámite sin respuesta',
    alternativa: 'Consultar el procedimiento oficial',
    folio: FOLIO
  });
  assert.equal(JSON.stringify(mock.llamadas[0].body).includes('no contestan'), false);
});

test('reconoce sinónimos y solicita únicamente los datos que falten', async () => {
  const mock = crearMock();
  const aportes = crearAportes({ fetchImpl: mock.fetchImpl, crearFolio: () => FOLIO });

  const primero = await aportes.responder('Quiero compartir una maña en CDMX; materia familiar.');
  assert.match(primero.texto, /traba/u);
  assert.deepEqual(primero.opciones, [
    'Me pidieron un cobro informal',
    'No han respondido el trámite',
    'No quisieron recibir el escrito'
  ]);

  const segundo = await aportes.responder('Me pidieron una mordida');
  assert.match(segundo.texto, /opción propones/u);
  assert.equal(mock.llamadas.length, 0);

  const tercero = await aportes.responder('Propongo pedir un acuse');
  assert.match(tercero.texto, /Entidad o ámbito: Ciudad de México/u);
  assert.match(tercero.texto, /Traba: Cobro informal/u);
  assert.match(tercero.texto, /Opción a investigar: Solicitar un acuse de recibo/u);
});


test('pide aclarar valores distintos del mismo campo y conserva los otros datos', async () => {
  const aportes = crearAportes({ fetchImpl: async () => ({ ok: true }), crearFolio: () => FOLIO });

  const aclaracion = await aportes.responder(
    'Quiero compartir una maña en Jalisco, de materia civil y laboral.'
  );
  assert.match(aclaracion.texto, /opción corresponde a materia/u);
  assert.deepEqual(aclaracion.opciones, ['Es Civil', 'Es Laboral']);

  const siguiente = await aportes.responder('La materia es laboral');
  assert.match(siguiente.texto, /traba/u);
  await aportes.responder('No contestan');
  const resumen = await aportes.responder('Consultar el procedimiento oficial');
  assert.match(resumen.texto, /Entidad o ámbito: Jalisco/u);
  assert.match(resumen.texto, /Materia: Laboral/u);
});

test('un reintento usa exactamente el mismo folio y payload', async () => {
  const mock = crearMock([new Error('sin respuesta de red'), { ok: true }]);
  const aportes = crearAportes({ fetchImpl: mock.fetchImpl, crearFolio: () => FOLIO });

  await aportes.responder('Quiero compartir una maña en Federal, materia civil, falta de intérprete; pedir asistencia de intérprete.');
  const error = await aportes.responder('Sí, enviar mi aporte');
  assert.match(error.texto, /mismo folio/u);
  const resultado = await aportes.responder('Reintentar');

  assert.match(resultado.texto, new RegExp(FOLIO));
  assert.equal(mock.llamadas.length, 2);
  assert.deepEqual(mock.llamadas[0].body, mock.llamadas[1].body);
  assert.equal(mock.llamadas[0].body.folio, FOLIO);
});

test('retirar pide folio y una confirmación separada, enviando solo el folio', async () => {
  const mock = crearMock();
  const aportes = crearAportes({ fetchImpl: mock.fetchImpl, crearFolio: () => FOLIO });

  const pedirFolio = await aportes.responder('Quiero retirar una aportación');
  assert.match(pedirFolio.texto, /folio UUID/u);
  assert.equal(mock.llamadas.length, 0);
  assert.equal(await aportes.responder('¿Qué hago en un asunto laboral?'), null);
  assert.match((await aportes.responder('¿Cuál es el folio?')).texto, /UUID que apareció/u);

  const pedirConfirmacion = await aportes.responder(FOLIO.toUpperCase());
  assert.match(pedirConfirmacion.texto, /¿Confirmas/u);
  assert.equal(pedirConfirmacion.texto.includes(FOLIO), false);
  assert.equal(mock.llamadas.length, 0);

  const resultado = await aportes.responder('Sí, retirar mi aporte');
  assert.match(resultado.texto, /quedó retirada/u);
  assert.equal(resultado.texto.includes(FOLIO), false);
  assert.equal(mock.llamadas.length, 1);
  assert.equal(mock.llamadas[0].url, '/api/retirar');
  assert.deepEqual(mock.llamadas[0].body, { folio: FOLIO });
});

test('preguntas no relacionadas y urgencias escapan al chat principal sin perder el paso', async () => {
  const aportes = crearAportes({ fetchImpl: async () => ({ ok: true }), crearFolio: () => FOLIO });

  await aportes.responder('Quiero compartir una maña');
  assert.equal(await aportes.responder('¿Qué hago si me detuvieron?'), null);
  assert.equal(await aportes.responder('Estoy en peligro, necesito ayuda urgente'), null);

  const siguiente = await aportes.responder('Jalisco');
  assert.match(siguiente.texto, /materia/u);
});

test('reiniciar borra el flujo y evita enviar datos pendientes', async () => {
  const mock = crearMock();
  const aportes = crearAportes({ fetchImpl: mock.fetchImpl, crearFolio: () => FOLIO });

  await aportes.responder('Quiero compartir una maña en Jalisco, materia civil, trámite sin respuesta; pedir un acuse.');
  aportes.reiniciar();
  assert.equal(await aportes.responder('Sí, enviar mi aporte'), null);
  assert.equal(mock.llamadas.length, 0);
  assert.match((await aportes.responder('Quiero retirar una aportación')).texto, /folio UUID/u);
});

test('acepta la orden de retiro con el folio en el mismo mensaje', async () => {
  const mock = crearMock();
  const aportes = crearAportes({ fetchImpl: mock.fetchImpl });
  const res = await aportes.responder('Quiero retirar mi aportación con folio ' + FOLIO);
  assert.match(res.texto, /confirmas/i);
  assert.equal(mock.llamadas.length, 0);
  await aportes.responder('Sí, retirar mi aporte');
  assert.equal(mock.llamadas.length, 1);
});
