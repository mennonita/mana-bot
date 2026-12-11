import test from 'node:test';
import assert from 'node:assert/strict';
import { crearDemanda } from '../public/demanda/conversacion.js';

const INICIAR = 'Preparar demanda laboral';
const CONTINUAR = 'Continuar mi borrador de demanda';
const GUARDAR = 'Guardar mi demanda';
const BORRAR = 'Borrar mi demanda';

function crearPerfil({ nombre = '', demanda = null } = {}) {
  const perfil = {
    nombre,
    llave: 'MANA1-' + 'x'.repeat(43),
    demanda,
    escrituras: [],
    async guardarDemanda(valor) {
      this.escrituras.push(structuredClone(valor));
      this.demanda = valor ? structuredClone(valor) : null;
    }
  };
  return perfil;
}

async function iniciarEntrevista(flujo) {
  const gate = await flujo.responder(INICIAR);
  assert(gate.opciones.includes('Sí, solo usaré datos ficticios'));
  const alcance = await flujo.responder(gate.opciones[0]);
  assert(alcance.opciones.includes('Sí, es empleo privado y despido individual ordinario'));
  return flujo.responder(alcance.opciones[0]);
}

test('acepta las opciones literales de consentimiento y alcance y comienza por nombre', async () => {
  const flujo = crearDemanda();
  const gate = await flujo.responder(INICIAR);
  const scope = await flujo.responder(gate.opciones[0]);
  const inicio = await flujo.responder(scope.opciones[0]);

  assert.equal(inicio.flujo, 'demanda');
  assert(inicio.ocultarPregunta);
  assert.match(inicio.texto, /nombre completamente ficticio/u);
  assert.doesNotMatch(inicio.texto, /tribunal/u);
  const trasNombre = await flujo.responder('Ana Ejemplo');
  assert.match(trasNombre.texto, /despido/u);
});

test('rechaza consentimiento y alcance con los textos negativos ofrecidos', async () => {
  const flujo = crearDemanda();
  const gate = await flujo.responder(INICIAR);
  const cancelada = await flujo.responder(gate.opciones[1]);
  assert.match(cancelada.texto, /Cancelé la entrevista/u);
  assert.equal(await flujo.responder('Ana Ejemplo'), null);

  const otra = crearDemanda();
  const gate2 = await otra.responder(INICIAR);
  const scope = await otra.responder(gate2.opciones[0]);
  const declinada = await otra.responder(scope.opciones[1]);
  assert.equal(declinada.pausarEntrevista, true);
  assert.match(declinada.texto, /solo cubre un despido individual/u);
  assert.equal(await otra.responder('¿Qué derechos tengo?'), null);
});

test('un cambio explícito de tema y una urgencia salen localmente sin guardar ni repetir datos', async () => {
  let writes = 0;
  const perfil = { nombre: '', get demanda() { return null; }, async guardarDemanda() { writes++; } };
  const flujo = crearDemanda({ perfil: () => perfil });
  await iniciarEntrevista(flujo);
  const textoPrivado = 'Cambiando de tema, ¿qué derechos laborales tengo si me despiden?';
  const pausa = await flujo.responder(textoPrivado);
  assert.equal(pausa.pausarEntrevista, true);
  assert.equal(pausa.texto.includes(textoPrivado), false);
  assert.equal(pausa.ocultarPregunta, true);
  assert.equal(writes, 0);
  const retomada = await flujo.responder(CONTINUAR);
  assert.match(retomada.texto, /nombre completamente ficticio/u);

  const urgencia = await flujo.responder('Hay peligro inmediato, mi teléfono es 3312345678, llama al 911');
  assert.equal(urgencia.pausarEntrevista, true);
  assert.match(urgencia.texto, /911/u);
  assert.equal(urgencia.texto.includes('3312345678'), false);
  assert.equal(writes, 0);
});

test('un aviso de caso real o un identificador no se repite ni se guarda como respuesta', async () => {
  const flujo = crearDemanda();
  await iniciarEntrevista(flujo);
  const real = await flujo.responder('Es un caso real, me llamo Juan Pérez');
  assert.equal(real.texto.includes('Juan Pérez'), false);
  assert.equal(real.ocultarPregunta, true);
  const mismaPregunta = await flujo.responder(CONTINUAR);
  assert.match(mismaPregunta.texto, /nombre completamente ficticio/u);

  const id = await flujo.responder('Mi CURP es ABCD900101HJKLMN01');
  assert.equal(id.texto.includes('ABCD900101HJKLMN01'), false);
  assert.match(id.texto, /No incluyas CURP/u);
  const siguiente = await flujo.responder('Omitir');
  assert.match(siguiente.texto, /despido/u);
});

test('la revisión conserva respuestas literales, marca pendientes y limita bloques', async () => {
  const flujo = crearDemanda();
  let actual = await iniciarEntrevista(flujo);
  const datos = {
    nombre: 'Persona Ficticia',
    despido: 'El aviso ficticio ocurrió el 8 de mayo.',
    hechos: 'La persona recibió un aviso escrito el 8 de mayo y pidió la razón del despido.',
    patron: 'Empresa de Ejemplo',
    domicilioPatron: 'Calle Inventada 123, Municipio Ficticio',
    actividad: 'Venta ficticia de libros',
    puesto: 'Auxiliar de ejemplo',
    ingreso: '2 de enero de 2024',
    salario: '$300 ficticios por día',
    prestaciones: 'Indemnización solicitada, sujeta a revisión profesional',
    pruebas: 'El aviso escrito busca demostrar la fecha; está disponible en el ejemplo.',
    conciliacion: 'No se ha acudido; pendiente de revisión',
    juicioPrevio: 'No lo sé',
    representacion: 'Comparecería por propio derecho',
    anexos: 'Ninguno por ahora',
    domicilioActor: 'Avenida Ficticia 456, Municipio Inventado',
    tribunal: 'Omitir'
  };
  const valores = Object.values(datos);
  for (let i = 0; i < valores.length; i++) {
    assert(actual.ocultarPregunta, 'cada turno de captura debe ocultar el mensaje original');
    actual = await flujo.responder(valores[i]);
  }
  assert(Array.isArray(actual.bloques));
  assert(actual.bloques.length <= 30);
  const texto = actual.bloques.map(b => b.texto).join('\n');
  assert(texto.includes(datos.hechos));
  assert(texto.includes(datos.pruebas));
  assert(texto.includes('https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf'));
  assert.match(texto, /Firma de la parte actora/u);
  assert.doesNotMatch(texto, /monto total|competencia corresponde a/u);
  assert(actual.texto.includes('Pendientes'));
});

test('guardar a mitad conserva el cursor y cancelar no deja una confirmación armada', async () => {
  const perfil = crearPerfil();
  const flujo = crearDemanda({ perfil: () => perfil });
  let actual = await iniciarEntrevista(flujo);
  actual = await flujo.responder('Nombre Ficticio');
  assert.match(actual.texto, /despido/u);

  const confirmacion = await flujo.responder(GUARDAR);
  assert.equal(perfil.escrituras.length, 0);
  assert(confirmacion.opciones.includes('Sí, guardar y continuar'));
  const guardada = await flujo.responder(confirmacion.opciones[0]);
  assert.equal(perfil.escrituras.length, 1);
  assert.equal(perfil.escrituras[0].campos.nombre, 'Nombre Ficticio');
  assert.equal(perfil.escrituras[0].campos.despido, '');
  assert.equal(guardada.bloques.length <= 30, true);

  const siguiente = await flujo.responder(CONTINUAR);
  assert.match(siguiente.texto, /despido/u);

  const cancelarSave = await flujo.responder(GUARDAR);
  const cancelada = await flujo.responder(cancelarSave.opciones[1]);
  assert.match(cancelada.texto, /No lo guardé/u);
  const stale = await flujo.responder(cancelarSave.opciones[0]);
  assert.equal(perfil.escrituras.length, 1);
  assert.doesNotMatch(stale.texto, /Guardé el borrador/u);
});

test('borrar requiere confirmación y limpia el transcript solo después de borrar', async () => {
  const perfil = crearPerfil();
  const flujo = crearDemanda({ perfil: () => perfil });
  const inicio = await iniciarEntrevista(flujo);
  await flujo.responder('Borrador Ficticio');
  const saved = await flujo.responder(GUARDAR);
  await flujo.responder(saved.opciones[0]);
  assert.equal(perfil.demanda.tipo, 'despido');

  const confirmacion = await flujo.responder(BORRAR);
  assert.equal(perfil.demanda.tipo, 'despido');
  const cancelada = await flujo.responder(confirmacion.opciones[1]);
  assert.equal(cancelada.limpiarConversacion, undefined);
  assert.equal(perfil.demanda.tipo, 'despido');

  const segunda = await flujo.responder(BORRAR);
  const borrada = await flujo.responder(segunda.opciones[0]);
  assert.equal(perfil.demanda, null);
  assert.equal(borrada.limpiarConversacion, true);
  assert.equal(borrada.pausarEntrevista, true);
});

test('retomar conserva la vista previa y pregunta por el primer campo pendiente', async () => {
  const perfil = crearPerfil({
    demanda: {
      tipo: 'despido',
      campos: { nombre: 'Persona Ficticia', hechos: 'Hecho ya escrito' }
    }
  });
  const flujo = crearDemanda({ perfil: () => perfil });
  const retomada = await flujo.responder('Retomar mi demanda');
  assert.match(retomada.texto, /Retomé tu borrador guardado/u);
  assert.match(retomada.texto, /despido/u);
  assert(Array.isArray(retomada.bloques));
  assert(retomada.bloques.some(b => b.texto.includes('Persona Ficticia')));
  assert.equal(perfil.escrituras.length, 0);
});
