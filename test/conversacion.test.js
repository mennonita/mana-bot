import test from 'node:test';
import assert from 'node:assert/strict';
import { crearConversacion } from '../public/conversacion.js';

function flujoSimulado(nombre) {
  const llamadas = [];
  const instancia = {
    async responder(pregunta, historial = []) {
      llamadas.push({ pregunta, historial });
      return { texto: nombre + ': respuesta local.' };
    },
    reiniciar() {}
  };
  return { llamadas, crear: () => instancia };
}

test('un texto sobre fundamento por escrito permanece en el flujo activo de aportes', async () => {
  const escritos = flujoSimulado('escrito');
  const aportes = flujoSimulado('aporte');
  const chat = crearConversacion({ crearEscritor: escritos.crear, crearAportes: aportes.crear });

  const inicio = await chat.responder('Quiero compartir una maña.');
  const siguiente = await chat.responder('La alternativa es solicitar fundamento por escrito.');

  assert.equal(inicio.flujo, 'aportar');
  assert.equal(siguiente.flujo, 'aportar');
  assert.equal(escritos.llamadas.length, 0);
  assert.equal(aportes.llamadas.length, 2);
});

test('una solicitud explícita de retiro conserva el texto y el folio en el flujo local', async () => {
  const aportes = flujoSimulado('aporte');
  const chat = crearConversacion({ crearAportes: aportes.crear });
  const pregunta = 'Quiero retirar mi aportación con folio 8f14e45f-ea4e-4a0b-9d3a-b4a1e6b1e2a9';

  const respuesta = await chat.responder(pregunta);

  assert.equal(respuesta.flujo, 'aportar');
  assert.equal(aportes.llamadas.length, 1);
  assert.equal(aportes.llamadas[0].pregunta, pregunta);
  assert.equal(aportes.llamadas[0].pregunta.includes('8f14e45f-ea4e-4a0b-9d3a-b4a1e6b1e2a9'), true);
});

test('el cambio explícito de tema sale del borrador sin invocar el escritor otra vez', async () => {
  const escritos = flujoSimulado('escrito');
  const aportes = flujoSimulado('aporte');
  const chat = crearConversacion({ crearEscritor: escritos.crear, crearAportes: aportes.crear });

  const inicio = await chat.responder('Quiero preparar un escrito de seguimiento para mi trámite.');
  const preguntaLegal = await chat.responder('Cambiando de tema, ¿qué derechos laborales tengo si me despiden?');

  assert.equal(inicio.flujo, 'escrito');
  assert.equal(preguntaLegal, null);
  assert.equal(escritos.llamadas.length, 1);
  assert.equal(aportes.llamadas.length, 0);
});

test('al iniciar un escrito solo recibe los dos pares legales recientes como contexto', async () => {
  const escritos = flujoSimulado('escrito');
  const chat = crearConversacion({ crearEscritor: escritos.crear });
  const historialLegal = [
    { pregunta: 'Pregunta anterior.', respuesta: 'Respuesta anterior.' },
    { pregunta: 'La oficina es Desarrollo Urbano de Zapopan.', respuesta: 'Respuesta jurídica.' },
    { pregunta: 'Última pregunta legal.', respuesta: 'Última respuesta.' }
  ];

  await chat.responder('Quiero preparar un escrito de seguimiento para mi trámite.', historialLegal);

  assert.deepEqual(escritos.llamadas[0].historial, historialLegal.slice(-2));
});

test('una emergencia evita ambos flujos locales aunque haya un escritor activo', async () => {
  const escritos = flujoSimulado('escrito');
  const aportes = flujoSimulado('aporte');
  const chat = crearConversacion({ crearEscritor: escritos.crear, crearAportes: aportes.crear });
  await chat.responder('Quiero preparar un escrito de seguimiento para mi trámite.');

  const emergencia = await chat.responder('Estoy en peligro ahora y me están golpeando.');

  assert.equal(emergencia, null);
  assert.equal(escritos.llamadas.length, 1);
  assert.equal(aportes.llamadas.length, 0);
});

test('el escrito recibe los hechos del asunto aunque la consulta jurídica no terminara', async () => {
  const recibidos = [];
  const chat = crearConversacion({
    crearEscritor: () => ({
      responder(pregunta, historial) {
        if (!pregunta.startsWith('Quiero un escrito')) return null;
        recibidos.push(historial.map(turno => turno.pregunta));
        return { texto: 'Borrador' };
      }
    }),
    crearAportes: () => ({ responder: () => null })
  });
  const datos = ['Entregué mi trámite en Atención Ciudadana.', 'Mi folio es DEMO-42.', 'Lo presenté el 3 de diciembre.', 'Mi nombre es Ana López.'];
  for (const dato of datos) assert.equal(await chat.responder(dato), null);
  await chat.responder('Quiero un escrito de seguimiento.');
  assert.deepEqual(recibidos[0], datos);

  await chat.responder('Cambiando de tema, voy a consultar otro trámite.');
  await chat.responder('Mi folio es OTRO-1.');
  await chat.responder('Quiero un escrito de seguimiento.');
  assert(!recibidos[1].some(pregunta => datos.includes(pregunta)));
  assert(recibidos[1].includes('Mi folio es OTRO-1.'));
  chat.reiniciar();
  await chat.responder('Quiero un escrito de seguimiento.');
  assert.deepEqual(recibidos[2], []);
});

test('retomar un trámite restablece solo los campos aprobados y permite corregirlos', async () => {
  const chat = crearConversacion({ obtenerNombre: () => 'Luz Prueba' });
  await chat.responder('Haz un escrito para mi trámite en Catastro, con folio OTRO-4.');
  const r = await chat.retomarTramite({ oficina:'Atención Ciudadana',folio:'DEMO-43',fecha:'3 de diciembre',nombre:'Intruso',peticion:'Otro asunto privado' });
  assert.deepEqual(r.datosTramite, {oficina:'Atención Ciudadana',folio:'DEMO-43',fecha:'3 de diciembre'});
  assert.equal(r.nombreEscrito,'Luz Prueba');
  assert.doesNotMatch(JSON.stringify(r.bloques),/Intruso|OTRO-4|Otro asunto privado/);
  const editado=await chat.responder('Cambia el folio a DEMO-44.');
  assert.equal(editado.datosTramite.folio,'DEMO-44');
  chat.reiniciar();
  const distinto=await chat.responder('Hazme un escrito para mi nuevo trámite.');
  assert.deepEqual(distinto.datosTramite,{});
});
