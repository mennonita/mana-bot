const rutasAnteriores = new Map([
  ['#preguntar', '/consulta/'],
  ['#cuenta', '/consulta/#cuenta'],
  ['#demanda', '/consulta/#demanda'],
  ['#escrito', '/consulta/#escrito'],
  ['#aportar', '/consulta/#aportar'],
  ['#retirar', '/consulta/#retirar'],
  ['#mission', '/proyecto/'],
  ['#examples', '/consulta/'],
  ['#workflow-heading', '#escrito-titulo'],
  ['#community-heading', '/participa/']
]);

function abrirRutaAnterior() {
  const destino = rutasAnteriores.get(location.hash);
  if (destino) location.replace(destino);
}

abrirRutaAnterior();
addEventListener('hashchange', abrirRutaAnterior);

const entradaInicio = document.querySelector('#entrada');
const campoInicio = document.querySelector('#pregunta-inicio');
const retomar = document.querySelector('#retomar-consulta');
const dialogoInicio = document.querySelector('#panel-consulta');
const formularioChat = dialogoInicio.querySelector('form');
const campoChat = dialogoInicio.querySelector('textarea');
const esperaInicio = document.querySelector('#panel-espera');
let cargaChat;
let envioInicial = false;
let disparador;
let historialPropio = Boolean(history.state?.consultaEnInicio);

// Mientras carga el controlador, Enter tampoco debe navegar ni enviar un formulario vacío.
formularioChat.addEventListener('submit', evento => evento.preventDefault());

function actualizarEntrada() {
  const activa = envioInicial || Boolean(document.querySelector('#current-turn').firstElementChild) ||
    formularioChat.getAttribute('aria-busy') === 'true' || Boolean(campoChat.value.trim());
  document.querySelector('#entrada-inicial').hidden = activa;
  retomar.hidden = !activa;
  entradaInicio.querySelector('label').textContent = activa ? 'Tu consulta' : '¿Qué pasó?';
}

function mostrarErrorDeCarga() {
  esperaInicio.hidden = false;
  esperaInicio.replaceChildren('No se pudo abrir el chat. ');
  const enlace = document.createElement('a');
  enlace.href = '/consulta/';
  enlace.textContent = 'Abrir la página de consulta';
  esperaInicio.append(enlace);
}

async function abrirConsulta(mensaje = '', guardarPaso = true) {
  if (dialogoInicio.open) return;
  disparador = document.activeElement;
  if (guardarPaso && !history.state?.consultaEnInicio) {
    try {
      history.pushState({ ...history.state, consultaEnInicio: true }, '');
      historialPropio = true;
    } catch { /* El panel también funciona sin historial. */ }
  }
  // El foco de entrada se queda en el título para poder leer sin abrir el teclado móvil.
  dialogoInicio.showModal();
  if (mensaje) {
    envioInicial = true;
    esperaInicio.textContent = 'Abriendo tu consulta…';
  }
  const boton = document.querySelector('#send-question');
  if (!cargaChat) {
    boton.disabled = true;
    cargaChat = import('/chat.js').then(() => { boton.disabled = false; })
      .catch(error => { cargaChat = undefined; throw error; });
  }
  try {
    await cargaChat;
    if (mensaje) {
      campoChat.value = mensaje;
      formularioChat.requestSubmit();
      campoInicio.value = '';
    }
  } catch {
    mostrarErrorDeCarga();
  } finally {
    if (mensaje) envioInicial = false;
    if (!dialogoInicio.open) actualizarEntrada();
  }
}

function cerrarConsulta() {
  if (historialPropio && history.state?.consultaEnInicio) history.back();
  else dialogoInicio.close();
}

document.querySelector('#cerrar-consulta').addEventListener('click', cerrarConsulta);
dialogoInicio.addEventListener('cancel', evento => {
  evento.preventDefault();
  cerrarConsulta();
});
dialogoInicio.addEventListener('close', () => {
  actualizarEntrada();
  if (!disparador?.isConnected || !disparador.getClientRects().length) {
    (retomar.hidden ? campoInicio : retomar).focus({ preventScroll: true });
  } else disparador.focus({ preventScroll: true });
});
window.addEventListener('popstate', () => {
  if (history.state?.consultaEnInicio) abrirConsulta('', false);
  else if (dialogoInicio.open) dialogoInicio.close();
});
if (history.state?.consultaEnInicio) abrirConsulta('', false);

entradaInicio.addEventListener('submit', evento => {
  evento.preventDefault();
  const mensaje = campoInicio.value.trim();
  if (!mensaje) {
    campoInicio.setCustomValidity('Escribe tu pregunta.');
    campoInicio.reportValidity();
    return;
  }
  abrirConsulta(mensaje);
});
campoInicio.addEventListener('input', () => campoInicio.setCustomValidity(''));
campoInicio.addEventListener('keydown', evento => {
  if (evento.key === 'Enter' && !evento.shiftKey && !evento.isComposing && evento.keyCode !== 229) {
    evento.preventDefault();
    entradaInicio.requestSubmit();
  }
});
retomar.addEventListener('click', () => abrirConsulta());
document.addEventListener('click', evento => {
  const enlace = evento.target.closest('a[href="/consulta/"]');
  if (!enlace || dialogoInicio.contains(enlace) || evento.defaultPrevented || evento.button !== 0 ||
      evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
  evento.preventDefault();
  const menu = document.querySelector('.mb-menu[aria-expanded="true"]');
  if (menu) menu.click();
  abrirConsulta();
});
