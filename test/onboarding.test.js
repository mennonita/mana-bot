import test from 'node:test';
import assert from 'node:assert/strict';
import {
  crearOnboardingCuenta,
  extraerLlaveCuenta,
  contieneMarcadorLlave
} from '../public/cuenta/onboarding.js';

const LLAVE = 'MANA1-' + 'a'.repeat(43);

function mockPerfil({ nombreInicial = '', restaurada = false } = {}) {
  let activa = false;
  let nombre = '';
  let llave = '';
  let guardarTramite = null;
  let recordada = restaurada;
  const eventos = [];
  const perfil = {
    get activa() { return activa; },
    get nombre() { return activa ? nombre : ''; },
    get llave() { return activa ? llave : ''; },
    get tramite() { return activa && guardarTramite ? { ...guardarTramite } : null; },
    async crear(valor = '') {
      eventos.push(['crear', valor]);
      activa = true;
      nombre = valor;
      llave = LLAVE;
    },
    async abrir(valor) {
      eventos.push(['abrir', valor]);
      if (valor !== LLAVE) throw Object.assign(new Error('no encontrada'), { status: 404 });
      activa = true;
      nombre = nombreInicial;
      llave = valor;
    },
    async guardar(valor) {
      eventos.push(['guardar', valor]);
      if (!activa) throw new Error('inactiva');
      nombre = valor;
    },
    async guardarTramite(valor) {
      eventos.push(['guardarTramite', valor]);
      if (!activa) throw new Error('inactiva');
      guardarTramite = valor ? { ...valor } : null;
    },
    async eliminar() {
      eventos.push(['eliminar']);
      activa = false;
      nombre = '';
      llave = '';
      guardarTramite = null;
      recordada = false;
    },
    cerrar() {
      eventos.push(['cerrar']);
      activa = false;
      nombre = '';
      llave = '';
      guardarTramite = null;
      recordada = false;
    },
    recordar(valor) {
      eventos.push(['recordar', valor]);
      recordada = valor;
    },
    async restaurar() {
      eventos.push(['restaurar']);
      if (recordada) {
        activa = true;
        nombre = nombreInicial;
        llave = LLAVE;
        return true;
      }
      return false;
    }
  };
  return { perfil, eventos };
}

function crearFlujo(options = {}) {
  const cuenta = mockPerfil(options);
  const descargadas = [];
  const cierres = [];
  const onboarding = crearOnboardingCuenta({
    crearPerfil: () => cuenta.perfil,
    descargarLlave: llave => descargadas.push(llave),
    onCierreExterno: () => cierres.push(true),
    window: { addEventListener() {} }
  });
  return { onboarding, ...cuenta, descargadas, cierres };
}

test('el menú tiene acciones visibles y la cuenta sigue siendo opcional', async () => {
  const { onboarding } = crearFlujo();
  const menu = await onboarding.iniciar();
  assert.deepEqual(menu.acciones.map(a => a.id), ['create', 'open', 'guest']);
  assert(menu.acciones.every(a => typeof a.texto === 'string' && a.texto.length > 0));
  assert.match(menu.texto, /solo si tú lo eliges/u);
  assert.match(menu.texto, /oficina, fecha de presentación y folio/u);
  assert.match(menu.texto, /seguir como visitante/u);
});

test('crear cuenta confirma antes de guardar el alias y solo recuerda el dispositivo tras una elección explícita', async () => {
  const { onboarding, perfil, eventos, descargadas } = crearFlujo();
  await onboarding.iniciar();
  const pedirNombre = await onboarding.accion('create');
  assert.deepEqual(pedirNombre.acciones.map(a => a.id), ['skip-name', 'cancel']);

  const confirmacion = await onboarding.responder('María Ángela Pérez');
  assert(confirmacion.acciones.some(a => a.id === 'confirm-create'));
  assert.equal(eventos.some(([id]) => id === 'crear'), false);

  const creada = await onboarding.accion('confirm-create');
  assert.equal(perfil.nombre, 'María Ángela Pérez');
  assert.deepEqual(creada.acciones.map(a => a.id), ['download-key', 'session-only']);
  assert.equal(Object.hasOwn(creada, 'limpiarConversacion'), false);
  assert.deepEqual(eventos.filter(([id]) => id === 'recordar').map(([, valor]) => valor), [false]);

  const recordar = await onboarding.accion('download-key');
  assert.deepEqual(descargadas, [LLAVE]);
  assert(recordar.acciones.some(a => a.id === 'remember'));
  await onboarding.accion('remember');
  assert.deepEqual(eventos.filter(([id]) => id === 'recordar').map(([, valor]) => valor), [false, true]);
});

test('seguir como visitante no crea ni recuerda un perfil', async () => {
  const { onboarding, eventos } = crearFlujo();
  await onboarding.iniciar();
  const respuesta = await onboarding.accion('guest');
  assert.match(respuesta.texto, /visitante/u);
  assert.equal(onboarding.enCurso, false);
  assert.equal(eventos.some(([id]) => id === 'crear' || id === 'recordar'), false);
});

test('abrir desde el archivo requiere elegir solo sesión o dispositivo personal', async () => {
  const { onboarding, perfil, eventos } = crearFlujo({ nombreInicial: 'Luz María' });
  await onboarding.iniciar();
  await onboarding.accion('open');
  assert.deepEqual(await onboarding.accion('pick-key-file'), {
    efecto: 'seleccionar-archivo'
  });

  const opened = await onboarding.abrirArchivo(LLAVE + '\n');
  assert.equal(perfil.activa, true);
  assert.equal(perfil.nombre, 'Luz María');
  assert.equal(opened.limpiarConversacion, true);
  assert(opened.acciones.some(a => a.id === 'remember'));
  assert(opened.acciones.some(a => a.id === 'session-only'));
  assert.equal(opened.texto.includes(LLAVE), false);
  assert.deepEqual(eventos.filter(([id]) => id === 'recordar').map(([, valor]) => valor), [false]);

  await onboarding.accion('session-only');
  assert.deepEqual(eventos.filter(([id]) => id === 'recordar').map(([, valor]) => valor), [false, false]);
});

test('intercepta llaves pegadas sin mostrarlas y atiende una urgencia de inmediato', async () => {
  const { onboarding, perfil } = crearFlujo();
  assert.equal(contieneMarcadorLlave('texto ordinario'), false);
  assert.equal(extraerLlaveCuenta('Abrir: ' + LLAVE), LLAVE);

  const secret = await onboarding.llavePegada('Abrir ' + LLAVE);
  assert(secret.acciones.some(a => a.id === 'open-pasted-key'));
  assert.equal(secret.texto.includes(LLAVE), false);
  assert.equal(onboarding.quitarLlaveCuenta('secreto ' + LLAVE), 'secreto [llave omitida]');
  assert.equal(perfil.activa, false);

  const urgent = await onboarding.llavePegada(LLAVE + ' Mi hija está en peligro ahora');
  assert.equal(urgent.urgente, true);
  assert.equal(urgent.limpiarConversacion, true);
  assert.equal(urgent.ocultarPregunta, true);
  assert.match(urgent.texto, /911/u);
  assert.equal(urgent.texto.includes(LLAVE), false);
  assert.equal(perfil.activa, false);
});

test('una pregunta de cuenta se responde en el flujo; una emergencia no exige repetir el mensaje', async () => {
  const { onboarding, perfil } = crearFlujo();
  await onboarding.iniciar();
  await onboarding.accion('create');
  const ayuda = await onboarding.responder('¿Puedo usar un alias?');
  assert.match(ayuda.texto, /solo se usa en futuros escritos/u);
  assert.equal(onboarding.enCurso, true);

  const urgente = await onboarding.responder('Mi pareja me está golpeando ahora');
  assert.equal(urgente.urgente, true);
  assert.equal(urgente.limpiarConversacion, true);
  assert.equal(urgente.ocultarPregunta, true);
  assert.match(urgente.texto, /911/u);
  assert.equal(urgente.texto.includes('pareja'), false);
  assert.equal(perfil.activa, false);
});

test('una pregunta jurídica sale del onboarding sin pedir que se vuelva a escribir', async () => {
  const { onboarding, eventos } = crearFlujo();
  await onboarding.iniciar();
  await onboarding.accion('create');
  const salida = await onboarding.responder('Cambiando de tema, ¿qué derechos laborales tengo si me despiden?');
  assert.equal(salida, null);
  assert.equal(onboarding.enCurso, false);
  assert.equal(eventos.some(([id]) => id === 'crear'), false);
});

test('al crear una cuenta desde el nombre del borrador conserva la conversación para guardar también el trámite', async () => {
  const { onboarding, perfil, eventos } = crearFlujo();
  const casoEnBorrador = { oficina: 'Catastro de Zapopan', fecha: '4 de noviembre de 2026', folio: 'ZAP-204' };

  await onboarding.iniciar();
  await onboarding.accion('guest');
  const offer = await onboarding.ofrecerNombreEscrito('María Ángela Pérez');
  assert(offer.acciones.some(a => a.id === 'save-draft-name'));
  const confirmacion = await onboarding.accion('save-draft-name');
  assert(confirmacion.acciones.some(a => a.id === 'confirm-create-draft-name'));

  const creada = await onboarding.accion('confirm-create-draft-name');
  assert.equal(perfil.nombre, 'María Ángela Pérez');
  assert.deepEqual(casoEnBorrador, { oficina: 'Catastro de Zapopan', fecha: '4 de noviembre de 2026', folio: 'ZAP-204' });
  assert.equal(Object.hasOwn(creada, 'limpiarConversacion'), false);
  assert.equal(eventos.some(([id]) => id === 'cerrar' || id === 'eliminar'), false);
  assert.equal(onboarding.perfil, perfil);
});

test('omite una oferta de nombre cuando la persona continúa editando el borrador', async () => {
  const { onboarding, eventos } = crearFlujo();
  await onboarding.ofrecerNombreEscrito('Ana López');
  const respuesta = await onboarding.responder('Agrega que me indiquen los siguientes pasos.');
  assert.equal(respuesta, null);
  assert.equal(onboarding.enCurso, false);
  assert.equal(await onboarding.ofrecerNombreEscrito('Ana López'), null);
  assert.equal(eventos.some(([id]) => id === 'crear' || id === 'guardar'), false);
});

test('no vuelve a pedir un nombre que ya se guardó y confirma su reemplazo', async () => {
  const { onboarding, perfil } = crearFlujo();
  await onboarding.iniciar();
  await onboarding.accion('create');
  await onboarding.responder('José Ángel Pérez');
  await onboarding.accion('confirm-create');
  await onboarding.accion('session-only');

  assert.equal(await onboarding.ofrecerNombreEscrito('José Ángel Pérez'), null);
  await onboarding.iniciar();
  const change = await onboarding.accion('change-name');
  assert(change.acciones.some(a => a.id === 'skip-name'));
  const confirm = await onboarding.responder('Luz María González');
  assert(confirm.acciones.some(a => a.id === 'rename-confirm'));
  assert.equal(perfil.nombre, 'José Ángel Pérez');
  await onboarding.accion('rename-confirm');
  assert.equal(perfil.nombre, 'Luz María González');
});

