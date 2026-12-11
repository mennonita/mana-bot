let onboarding;
let accionesTramite;
let demanda;
let cargaDemanda;
let protegerEntrevista = false;
let guardarTrasAbrirCuenta = false;
const continuarDemanda = 'Continuar mi borrador de demanda';
function encargarDemanda() {
  if (!cargaDemanda) cargaDemanda = import('./demanda/conversacion.js').then(({crearDemanda}) => {
    demanda = crearDemanda({perfil: () => onboarding?.activa ? onboarding.perfil : null});
    return demanda;
  }).catch(error => { cargaDemanda = undefined; throw error; });
  return cargaDemanda;
}

function solicitaDemanda(texto) {
  const t = texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
  const mencionaDatos = /\b(?:me llamo|mi (?:nombre|domicilio|direccion|salario|rfc|curp)|el (?:demandado|patron) (?:es|se llama))\b/u;
  if (/\bdemanda(?:r|s)?\b/u.test(t) && mencionaDatos.test(t)) return true;
  return /\b(?:demandas? laborales?|demanda por despido|(?:prepar\w*|redact\w*|present\w*|escrib\w*|interpon\w*|poner|meter|levantar|hacer|hazme|quiero|necesito|guardar|retomar|borrar|eliminar|continuar|abrir|ver)\b.{0,70}\bdemanda|quiero demandar|ayudame a demandar)\b/u.test(t);
}
const cuentaLista = import('./cuenta/onboarding.js').then(async ({crearOnboardingCuenta}) => {
  onboarding = crearOnboardingCuenta({onCierreExterno: () => limpiarConversacion()});
  await onboarding.inicializar();
}).catch(() => { /* La orientación y el escrito siguen disponibles para visitantes. */ });
const tramitesListos = import('./cuenta/tramite.js').then(({crearAccionesTramite}) => {
  accionesTramite = crearAccionesTramite({
    perfil: () => onboarding?.perfil,
    recuperar: async tramite => (await cargarControlador()).retomarTramite(tramite)
  });
}).catch(() => { /* Los borradores pueden prepararse sin guardarlos. */ });

let controladorLocal;
let cargaControlador;
function cargarControlador() {
  if (!cargaControlador) cargaControlador = import('./conversacion.js').then(({crearConversacion}) => {
    controladorLocal = crearConversacion({obtenerNombre: () => onboarding?.nombre || ''});
    return controladorLocal;
  }).catch(error => { cargaControlador = undefined; throw error; });
  return cargaControlador;
}

const accountOpen = document.querySelector('#account-open');
const accountKeyFile = document.querySelector('#account-key-file');
const questionSuggestions = document.querySelectorAll('button[data-question]');
const panel = document.querySelector('#conversation');
const consultation = document.querySelector('#consultation');
const dialogo = consultation.closest('dialog');
const editor = document.querySelector('#preguntar');
const submitted = document.querySelector('#submitted');
const submittedText = document.querySelector('#submitted-text');
const currentTurn = document.querySelector('#current-turn');
const previousTurns = document.querySelector('#previous-turns');
const turnHistory = document.querySelector('#turn-history');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let lastQuestion = '';
let replacingQuestion = false;
const questionComposer = document.querySelector('#question-composer');
const questionInput = document.querySelector('#question-input');
const indicacionGeneral = questionInput.placeholder;
const sendQuestionButton = document.querySelector('#send-question');
const clearChatButton = document.querySelector('#clear-chat');
const questionStatus = document.querySelector('#question-status');
const questionError = document.querySelector('#question-error');
const chatThread = document.querySelector('#chat-thread');
const conversationLabel = document.querySelector('#conversation-label');
const continueQuestionLink = document.querySelector('#continue-question');

const intentosEnlace = {
  cuenta: 'Mi cuenta',
  demanda: 'Preparar demanda laboral',
  escrito: 'Quiero preparar un escrito de seguimiento para mi trámite.',
  aportar: 'Quiero compartir una maña.',
  retirar: 'Quiero retirar una aportación.'
};
const cambiarAOrientacion = 'Cambiar a orientación jurídica';
const tiposBloque = new Set(['titulo', 'aviso', 'normal']);
let successfulTurns = [];
let activeQuestionController;
let activeQuestionTimer;
let routingTurn = false;
let conversationEpoch = 0;
let draftRevision = 0;
let accountRevision = 0;
let caseActionRevision = 0;
let lastLocationIntentUrl = '';

function editQuestion() {
  replacingQuestion = true;
  showEditor(lastQuestion);
}
document.querySelector('#edit-question').addEventListener('click', editQuestion);
document.querySelector('#edit-mobile')?.addEventListener('click', editQuestion);

function displayQuestion(question) {
  return question.replace(/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}/gi, '[Folio]');
}

function showEditor(value) {
  if (!dialogo) {
    consultation.dataset.view = 'entry';
    editor.hidden = false;
    submitted.hidden = true;
    panel.hidden = true;
  }
  questionInput.value = value;
  questionInput.focus();
  questionInput.setSelectionRange(value.length, value.length);
}

function showQuestionChat(question) {
  const safeQuestion = displayQuestion(question);
  lastQuestion = safeQuestion === question ? question : '';
  document.querySelector('#edit-question').hidden = false;
  consultation.dataset.view = 'thread';
  panel.hidden = false;
  chatThread.hidden = false;
  if (dialogo) {
    document.querySelector('#panel-espera').hidden = true;
    const lectura = document.querySelector('#lectura-consulta');
    lectura.scrollTop += currentTurn.getBoundingClientRect().top - lectura.getBoundingClientRect().top - 16;
  } else {
    submittedText.textContent = safeQuestion;
    editor.hidden = true;
    submitted.hidden = false;
    conversationLabel.textContent = 'Consulta';
    document.querySelector('#edit-mobile').hidden = false;
    continueQuestionLink.textContent = 'Continuar consulta';
    continueQuestionLink.hidden = false;
  }
  clearChatButton.hidden = false;
}

function resetThreadView() {
  consultation.dataset.view = 'entry';
  editor.hidden = false;
  if (submitted) submitted.hidden = true;
  if (dialogo) {
    const espera = document.querySelector('#panel-espera');
    espera.hidden = false;
    if (questionComposer.hasAttribute('aria-busy')) {
      espera.textContent = '¿Qué quieres consultar?';
    }
  }
  panel.hidden = true;
  clearChatButton.hidden = true;
}

function focusResponse(references) {
  if (dialogo) return;
  const active = document.activeElement;
  if (consultation.dataset.view !== 'thread' || currentTurn.firstElementChild !== references.turn) return;
  if (active === document.body || active === panel || references.turn.contains(active)) {
    references.responseKind.focus();
  }
}

function renderResponse(references, update) {
  const apply = () => {
    if (!references.turn.isConnected) return;
    update();
  };
  if (dialogo || consultation.dataset.view !== 'thread' || reduceMotion.matches || !document.startViewTransition) {
    apply();
    focusResponse(references);
    return;
  }
  const transition = document.startViewTransition(apply);
  transition.updateCallbackDone.then(() => focusResponse(references), () => {});
}

continueQuestionLink?.addEventListener('click', event => {
  event.preventDefault();
  replacingQuestion = false;
  showEditor('');
});

function setQuestionBusy(busy) {
  questionComposer.setAttribute('aria-busy', String(busy));
  sendQuestionButton.disabled = busy;
  accountOpen.disabled = busy;
  for (const button of questionSuggestions) button.disabled = busy;
  for (const button of chatThread.querySelectorAll('.retry-turn, .chat-option')) {
    button.disabled = busy || button.dataset.expired === 'true';
  }
}

function createQuestionTurn(question) {
  const turn = document.createElement('article');
  turn.className = 'chat-turn';

  const user = document.createElement('div');
  user.className = 'chat-question';
  const userLabel = document.createElement('strong');
  userLabel.textContent = 'Tu pregunta';
  const userText = document.createElement('p');
  userText.textContent = displayQuestion(question);
  user.append(userLabel, userText);

  const response = document.createElement('div');
  response.className = 'chat-response';
  const responseKind = document.createElement('h2');
  responseKind.className = 'response-title';
  responseKind.tabIndex = -1;
  responseKind.textContent = 'Preparando respuesta';

  const answerText = document.createElement('div');
  answerText.className = 'chat-answer is-pending';
  answerText.textContent = 'Revisando tu mensaje…';
  const sourcePanel = document.createElement('section');
  sourcePanel.className = 'chat-sources';
  sourcePanel.hidden = true;
  const sourceHeading = document.createElement('h3');
  sourceHeading.textContent = 'Fuentes oficiales';
  const sourcesNote = document.createElement('p');
  sourcesNote.className = 'sources-note';
  sourcesNote.textContent = 'Los enlaces se abren en otra pestaña.';
  const sourceItems = document.createElement('ul');
  sourcePanel.append(sourceHeading, sourcesNote, sourceItems);
  response.append(responseKind, answerText, sourcePanel);

  const turnStatus = document.createElement('p');
  turnStatus.className = 'chat-turn-status';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'retry-turn';
  retry.textContent = 'Reintentar esta pregunta';
  retry.hidden = true;
  const references = { turn, answerText, responseKind, sourcePanel, sourceItems, turnStatus, retry };
  retry.addEventListener('click', () => requestQuestion(question, references));

  turn.append(user, response, turnStatus, retry);
  chatThread.hidden = false;
  if (currentTurn.firstElementChild) {
    if (dialogo) previousTurns.append(currentTurn.firstElementChild);
    else previousTurns.prepend(currentTurn.firstElementChild);
    turnHistory.hidden = false;
  }
  currentTurn.append(turn);
  return references;
}

function normalizeResponseSources(sources) {
  if (!Array.isArray(sources)) return [];
  return sources.map(source => {
    if (typeof source?.titulo !== 'string' || typeof source?.url !== 'string') return null;
    const titulo = source.titulo.trim().slice(0, 240);
    if (!titulo) return null;
    try {
      const url = new URL(source.url);
      if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.href.length > 2048) return null;
      return { titulo, url: url.href };
    } catch {
      return null;
    }
  });
}

function makeSourceLink(url, title) {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = title;
  link.setAttribute('aria-label', title + ', abre en otra pestaña');
  return link;
}

function createSourceRow(source) {
  const item = document.createElement('li');
  const url = new URL(source.url);
  const pdf = url.pathname.toLowerCase().endsWith('.pdf');
  const link = makeSourceLink(url.href, '');
  link.className = 'source-link';
  link.setAttribute('aria-label', source.titulo + (pdf ? ', PDF' : '') + ', abre en otra pestaña');
  const body = document.createElement('span');
  const name = document.createElement('span');
  name.className = 'source-name';
  name.textContent = source.titulo;
  const destination = document.createElement('small');
  destination.className = 'source-meta';
  destination.textContent = (pdf ? 'PDF · ' : '') + url.hostname.replace(/^www\./, '');
  body.append(name, destination);
  const arrow = document.createElement('span');
  arrow.textContent = '↗';
  arrow.setAttribute('aria-hidden', 'true');
  link.append(body, arrow);
  item.append(link);
  return item;
}

function appendCitationText(target, text, sources) {
  const citationPattern = /\[(\d+)\]/g;
  let cursor = 0;
  let match;
  while ((match = citationPattern.exec(text)) !== null) {
    target.append(document.createTextNode(text.slice(cursor, match.index)));
    const source = sources[Number(match[1]) - 1];
    if (source) {
      const link = makeSourceLink(source.url, match[0]);
      link.className = 'inline-citation';
      link.setAttribute('aria-label', 'Fuente ' + match[1] + ', ' + source.titulo + ', abre en otra pestaña');
      target.append(link);
    } else {
      target.append(document.createTextNode(match[0]));
    }
    cursor = citationPattern.lastIndex;
  }
  target.append(document.createTextNode(text.slice(cursor)));
}

function appendTextWithCitations(target, text, sources) {
  for (const block of text.split(/\r?\n[ \t]*\r?\n+/u)) {
    if (!block.trim()) continue;
    const paragraph = document.createElement('p');
    appendCitationText(paragraph, block, sources);
    target.append(paragraph);
  }
}

function appendPlainText(target, text) {
  for (const block of text.split(/\r?\n[ \t]*\r?\n+/u)) {
    if (!block.trim()) continue;
    const paragraph = document.createElement('p');
    paragraph.textContent = block;
    target.append(paragraph);
  }
}

function normalizeDraftBlocks(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 30) return null;
  const blocks = value.map(block => {
    if (!block || !tiposBloque.has(block.tipo) || typeof block.texto !== 'string' || !block.texto.trim()) return null;
    return { tipo: block.tipo, texto: block.texto };
  });
  return blocks.every(Boolean) ? blocks : null;
}

function invalidatePreviousDrafts() {
  for (const controls of chatThread.querySelectorAll('.draft-downloads')) {
    controls.classList.add('is-previous');
    for (const button of controls.querySelectorAll('button')) button.disabled = true;
    const note = controls.querySelector('.draft-version-note');
    if (note) note.textContent = 'Versión anterior. Revisa la vista previa más reciente para descargar.';
  }
}

async function downloadDraft(formato, bloques, revision, button, status, archivo) {
  if (button.disabled) return;
  button.disabled = true;
  status.textContent = 'Preparando el archivo en este dispositivo…';
  try {
    const motor = await import('./escrito/crear/motor.js');
    if (typeof motor.exportarEscrito !== 'function') throw new TypeError('No está disponible exportarEscrito.');
    const blob = await motor.exportarEscrito(formato, bloques);
    if (revision !== draftRevision) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = archivo + '.' + formato;
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    status.textContent = 'Archivo descargado. Revisa el documento antes de usarlo.';
  } catch {
    if (revision === draftRevision) {
      status.textContent = 'No se pudo preparar el archivo. Revisa la vista previa e inténtalo de nuevo.';
      button.disabled = false;
    }
  }
}

function renderDraftPreview(target, rawBlocks, turn, esDemanda = false) {
  const archivo = esDemanda ? 'demanda-laboral-de-practica' : 'borrador-maña-bot';
  const bloques = normalizeDraftBlocks(rawBlocks);
  if (!bloques) return;
  invalidatePreviousDrafts();
  const revision = ++draftRevision;
  const preview = document.createElement('section');
  preview.className = 'chat-document-preview';
  preview.setAttribute('aria-label', 'Vista previa del escrito');
  const heading = document.createElement('h4');
  heading.textContent = 'Vista previa del escrito';
  const documentBody = document.createElement('div');
  documentBody.className = 'chat-document';
  for (const block of bloques) {
    const node = block.tipo === 'titulo' ? document.createElement('h5') : document.createElement('p');
    node.className = 'document-block document-' + block.tipo;
    node.textContent = block.texto;
    documentBody.append(node);
  }
  const controls = document.createElement('div');
  controls.className = 'draft-downloads';
  controls.setAttribute('aria-label', 'Descargar el borrador');
  const note = document.createElement('p');
  note.className = 'draft-version-note';
  note.textContent = 'Vista previa actual. Los archivos se preparan en este dispositivo.';
  controls.append(note);
  const status = document.createElement('p');
  status.className = 'draft-download-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const word = document.createElement('button');
  word.type = 'button';
  word.textContent = 'Descargar Word';
  const pdf = document.createElement('button');
  pdf.type = 'button';
  pdf.textContent = 'Descargar PDF';
  word.addEventListener('click', () => downloadDraft('docx', bloques, revision, word, status, archivo));
  pdf.addEventListener('click', () => downloadDraft('pdf', bloques, revision, pdf, status, archivo));
  controls.append(word, pdf, status);
  preview.append(heading, documentBody, controls);
  target.append(preview);
  turn.classList.add('has-draft-preview');
}

function expirarControles(selector) {
  for (const boton of chatThread.querySelectorAll(selector)) {
    boton.dataset.expired = 'true';
    boton.disabled = true;
  }
}

function renderAccountActions(target, actions) {
  if (!Array.isArray(actions) || !actions.length) return;
  const revision = accountRevision;
  const container = document.createElement('div');
  container.className = 'chat-options';
  for (const {id,texto} of actions) {
    if (typeof id !== 'string' || typeof texto !== 'string' || !texto.trim()) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chat-option';
    button.dataset.accountAction = id;
    button.textContent = texto;
    button.addEventListener('click', () => {
      if (revision !== accountRevision || button.disabled) return;
      if (id === 'pick-key-file') {
        accountKeyFile.value = '';
        accountKeyFile.click();
        return;
      }
      sendTurn(texto,{accountAction:id});
    });
    container.append(button);
  }
  if (container.childElementCount) target.append(container);
}

function renderLocalOptions(target, options, contexto = null) {
  if (!Array.isArray(options) || !options.length) return;
  const container = document.createElement('div');
  container.className = 'chat-options';
  container.setAttribute('aria-label', 'Opciones de respuesta');
  for (const option of options.slice(0, 8)) {
    if (typeof option !== 'string' || !option.trim()) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chat-option';
    button.textContent = option;
    const revision = caseActionRevision;
    const versionBorrador = draftRevision;
    if (contexto === 'demanda') button.dataset.demandaAction = 'true';
    else if (contexto) button.dataset.tramiteAction = contexto;
    button.addEventListener('click', () => {
      if (button.disabled || (contexto === 'borrador' && versionBorrador !== draftRevision) ||
          (contexto === 'accion' && revision !== caseActionRevision)) return;
      if (option === cambiarAOrientacion) {
        controladorLocal?.desactivar();
        sendTurn(option, { localOnly: true, textoRespuesta: 'Listo. Escribe tu pregunta jurídica y la revisaré con fuentes oficiales. Los mensajes del borrador o aporte no forman parte de esa consulta.' });
      } else {
        sendTurn(option);
      }
    });
    container.append(button);
  }
  if (container.childElementCount) target.append(container);
}

function renderLocalResponse(response, references) {
  document.querySelector('#edit-question').hidden = true;
  if (!dialogo) document.querySelector('#edit-mobile').hidden = true;
  references.answerText.replaceChildren();
  references.answerText.classList.remove('is-pending');
  references.responseKind.textContent = response.flujo === 'demanda' ? 'Expediente de práctica' : response.flujo === 'escrito'
    ? 'Borrador en esta pantalla'
    : response.flujo === 'aportar' ? 'Aporte en esta pantalla' : 'Respuesta en esta pantalla';
  appendPlainText(references.answerText, response.texto.trim());
  const blocks = normalizeDraftBlocks(response.bloques);
  questionInput.placeholder = response.flujo === 'demanda'
    ? 'Responde con datos ficticios o escribe «omitir».'
    : blocks ? 'Dime qué dato quieres agregar o corregir en tu escrito.' : indicacionGeneral;
  if (blocks) {
    renovarAccionesTramite();
    renderDraftPreview(references.answerText, blocks, references.turn, response.flujo === 'demanda');
    if (response.flujo === 'demanda') accionesTramite?.limpiar();
    else accionesTramite?.verBorrador(response.datosTramite);
  }
  const contextoOpciones = {tramite: 'accion', demanda: 'demanda'}[response.flujo];
  renderLocalOptions(references.answerText, response.opciones, contextoOpciones);
  if (blocks && response.flujo !== 'demanda') renderLocalOptions(references.answerText, accionesTramite?.opciones(), 'borrador');
  renderAccountActions(references.answerText, response.acciones);
  if (response.flujo === 'demanda' && (blocks || !chatThread.querySelector('[data-fuente-demanda]'))) {
    const fuente = document.createElement('a');
    fuente.href = 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf#page=355';
    fuente.dataset.fuenteDemanda = '';
    fuente.rel = 'noreferrer';
    fuente.target = '_blank';
    fuente.textContent = 'Ley Federal del Trabajo · requisitos del artículo 872';
    const ayuda = document.createElement('a');
    ayuda.href = 'https://www.gob.mx/profedet/articulos/que-hacer-si-te-despiden-profedet-defiende-tus-derechos-laborales';
    ayuda.rel = 'noreferrer';
    ayuda.target = '_blank';
    ayuda.textContent = 'Orientación gratuita para un caso real · PROFEDET';
    references.answerText.append(fuente, document.createElement('br'), ayuda);
  }
  if (response.flujo === 'cuenta' && demanda?.activa)
    renderLocalOptions(references.answerText, [continuarDemanda]);
  if (response.acciones?.some(a => a.id === 'logout')) {
    if (onboarding?.perfil?.demanda)
      renderLocalOptions(references.answerText, ['Retomar mi demanda', 'Borrar mi demanda']);
    renderLocalOptions(references.answerText, accionesTramite?.menu(), 'accion');
  }
  questionStatus.textContent = 'Respuesta lista en esta pantalla.';
  if (!dialogo && questionInput.value.trim() === references.turn.querySelector('.chat-question p')?.textContent) {
    questionInput.value = '';
  }
  focusResponse(references);
}

function showLocalError(references, message) {
  references.answerText.replaceChildren();
  references.answerText.classList.remove('is-pending');
  references.responseKind.textContent = 'No se pudo continuar';
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  references.answerText.append(paragraph);
  questionStatus.textContent = message;
}

async function requestQuestion(question, references) {
  if (activeQuestionController) return;
  const controller = new AbortController();
  activeQuestionController = controller;
  const timer = setTimeout(() => controller.abort(), 90000);
  activeQuestionTimer = timer;
  references.responseKind.textContent = 'Consultando fuentes oficiales';
  const documento = document.createElement('span');
  documento.className = 'busqueda-fuentes';
  documento.setAttribute('aria-hidden', 'true');
  const lupa = document.createElement('span');
  lupa.className = 'busqueda-lupa';
  documento.append(lupa);
  references.answerText.replaceChildren(documento);
  references.answerText.classList.add('is-pending');
  references.turnStatus.textContent = '';
  references.retry.hidden = true;
  setQuestionBusy(true);
  questionStatus.textContent = 'Consultando fuentes oficiales. Puede tardar hasta 90 segundos.';

  const historial = successfulTurns.slice(-2).map(turn => ({
    pregunta: turn.pregunta.slice(0, 650),
    respuesta: turn.respuesta.slice(0, 1600)
  }));

  try {
    const response = await fetch('/api/preguntas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pregunta: question, historial }),
      signal: controller.signal
    });
    if (response.status === 429) {
      const error = new Error('rate-limited');
      error.retryAfter = Number(response.headers.get('Retry-After')) || 0;
      throw error;
    }
    if (!response.ok) throw new Error('request-failed');
    const answer = await response.json();
    const texto = typeof answer?.texto === 'string' ? answer.texto.trim() : '';
    if (!texto || !['orientacion', 'aclaracion'].includes(answer?.tipo)) throw new Error('invalid-response');
    if (activeQuestionController !== controller) return;

    const reformular = answer.tipo === 'aclaracion' &&
      (answer.motivo === 'entrada_invalida' || answer.motivo === 'fuera_de_tema');
    const sources = reformular ? [] : normalizeResponseSources(answer.fuentes);
    renderResponse(references, () => {
      references.answerText.replaceChildren();
      references.answerText.classList.remove('is-pending');
      appendTextWithCitations(references.answerText, texto, sources);
      const firstParagraph = references.answerText.firstElementChild;
      if (reformular) {
        references.responseKind.textContent = answer.motivo === 'fuera_de_tema' ? 'Consultas sobre tus derechos' : 'Cuéntame qué pasó';
      } else if (firstParagraph && firstParagraph.textContent.trim().length <= 125) {
        references.responseKind.replaceChildren(...firstParagraph.childNodes);
        firstParagraph.remove();
      } else {
        references.responseKind.textContent = answer.tipo === 'aclaracion' ? 'Un dato para continuar' : 'Tu orientación';
        firstParagraph?.classList.add('answer-lead');
      }
      references.sourceItems.replaceChildren(...sources.filter(Boolean).map(createSourceRow));
      references.sourcePanel.hidden = !sources.some(Boolean);
      references.turnStatus.textContent = '';
    });
    if (!reformular) successfulTurns.push({ pregunta: question, respuesta: texto.slice(0, 1600) });
    if (!dialogo && consultation.dataset.view === 'thread' && questionInput.value.trim() === question) questionInput.value = '';
    if (reformular) questionStatus.textContent = 'Puedes reformular tu consulta.';
    else questionStatus.textContent = answer.tipo === 'aclaracion' ? 'Hace falta un dato para continuar.' : 'Respuesta lista en la conversación.';
  } catch (error) {
    if (activeQuestionController !== controller) return;
    references.answerText.textContent = '';
    references.answerText.classList.remove('is-pending');
    let message;
    if (error?.name === 'AbortError') {
      message = 'La consulta tardó más de 90 segundos.';
    } else if (error?.message === 'rate-limited') {
      message = error.retryAfter > 0 && error.retryAfter <= 600
        ? 'Hay muchas consultas en este momento. Espera ' + error.retryAfter + ' segundos y vuelve a intentarlo.'
        : 'Hay muchas consultas en este momento. Espera un momento y vuelve a intentarlo.';
    } else {
      message = 'No se pudo completar la respuesta.';
    }
    references.responseKind.textContent = 'No se pudo responder';
    references.turnStatus.textContent = message;
    references.retry.hidden = false;
    focusResponse(references);
    questionStatus.textContent = message + ' Puedes intentarlo de nuevo o escribir otra pregunta.';
  } finally {
    clearTimeout(timer);
    if (activeQuestionController === controller) {
      activeQuestionController = undefined;
      if (activeQuestionTimer === timer) activeQuestionTimer = undefined;
      setQuestionBusy(false);
    }
  }
}

function renovarAccionesCuenta() {
  accountRevision += 1;
  expirarControles('[data-account-action]');
}
function renovarAccionesTramite(incluirBorrador = true) {
  caseActionRevision += 1;
  expirarControles(incluirBorrador ? '[data-tramite-action]' : '[data-tramite-action="accion"]');
}

const marcadorLlave = /MANA1-/iu;
const menuCuenta = /^(?:mi cuenta|abrir mi cuenta)[.!]?$/iu;
const crearCuenta = /^(?:(?:quiero )?crear (?:una |mi )?cuenta)[.!]?$/iu;
const cuentaNoDisponible = {
  flujo:'cuenta', texto:'Mi cuenta no está disponible en este momento. Puedes seguir como visitante.'
};

async function sendTurn(question, options = {}) {
  const clean = question.trim();
  if (!clean) return;
  const conLlave = marcadorLlave.test(clean);
  if (conLlave) questionInput.value = '';
  if (routingTurn || activeQuestionController) {
    if (conLlave) questionStatus.textContent = 'Se retiró la llave del campo. Espera a que termine la respuesta para abrir Mi cuenta.';
    return;
  }
  if (dialogo && questionInput.value.trim() === clean) questionInput.value = '';
  questionStatus.textContent = '';
  let epoch = conversationEpoch;
  let references;
  function mostrar(etiqueta) {
    references = createQuestionTurn(etiqueta);
    showQuestionChat(etiqueta);
    focusResponse(references);
    return references;
  }
  routingTurn = true;
  expirarControles('[data-demanda-action]');
  setQuestionBusy(true);
  try {
    await Promise.all([cuentaLista,tramitesListos]);
    if (epoch !== conversationEpoch) return;
    const enCuenta = Boolean(onboarding?.enCurso);
    const teniaCuenta = Boolean(onboarding?.activa);
    const abreMenu = menuCuenta.test(clean), creaCuenta = crearCuenta.test(clean);
    let respuestaLocal;
    if (conLlave) {
      respuestaLocal = await onboarding?.llavePegada(clean) || cuentaNoDisponible;
    } else if (options.archivo !== undefined) {
      respuestaLocal = await onboarding?.abrirArchivo(options.archivo) || cuentaNoDisponible;
    } else if (options.accountAction) {
      respuestaLocal = await onboarding?.accion(options.accountAction) || cuentaNoDisponible;
    } else if (abreMenu || creaCuenta) {
      respuestaLocal = await onboarding?.iniciar() || cuentaNoDisponible;
      if (creaCuenta && onboarding && !onboarding.activa) respuestaLocal = await onboarding.accion('create');
    } else if (options.localOnly) {
      demanda?.reiniciar();
      protegerEntrevista = false;
      onboarding?.cancelar();
      accionesTramite?.limpiar();
      renovarAccionesTramite();
      respuestaLocal = {texto:options.textoRespuesta};
    } else if (solicitaDemanda(clean) || (protegerEntrevista && !enCuenta && !options.intencion)) {
      const estabaEnEntrevista = protegerEntrevista;
      protegerEntrevista = true;
      onboarding?.cancelar();
      accionesTramite?.limpiar();
      controladorLocal?.desactivar();
      try {
        const flujo = await encargarDemanda();
        if (epoch !== conversationEpoch) return;
        if (!teniaCuenta && flujo.activa && /^guardar (?:mi |la |esta )?demanda[.!]?$/iu.test(clean))
          guardarTrasAbrirCuenta = true;
        if (onboarding?.esEmergencia(clean)) {
          flujo.reiniciar();
          respuestaLocal = { flujo:'demanda', texto:'Si estás en peligro inmediato en México, llama al 911 en cuanto sea seguro.' };
        } else {
          respuestaLocal = await flujo.responder(clean);
          if (!respuestaLocal) {
            respuestaLocal = estabaEnEntrevista
              ? { flujo:'demanda', texto:'La entrevista quedó en pausa. Puedes escribir una nueva pregunta jurídica sin datos personales o retomar tu borrador.', opciones:[continuarDemanda], pausarEntrevista:true }
              : await flujo.responder('Preparar demanda laboral');
          }
        }
        protegerEntrevista = flujo.activa && !respuestaLocal.pausarEntrevista;
      } catch {
        respuestaLocal = {flujo:'demanda',texto:'No pude continuar la entrevista privada. Puedes volver a intentarlo o borrar la conversación.',opciones:[continuarDemanda]};
      }
    } else {
      if (options.intencion) { demanda?.reiniciar(); protegerEntrevista = false; }
      respuestaLocal = await accionesTramite?.responder(clean);
      if (respuestaLocal) {
        onboarding?.cancelar();
        renovarAccionesTramite(false);
      } else if (enCuenta && !options.intencion) {
        respuestaLocal = await onboarding.responder(clean);
      }
    }

    if (epoch !== conversationEpoch) return;
    if (respuestaLocal?.efecto === 'seleccionar-archivo') {
      accountKeyFile.value = '';
      accountKeyFile.click();
      return;
    }
    if (respuestaLocal?.limpiarConversacion) {
      const conservar = guardarTrasAbrirCuenta && !teniaCuenta && onboarding?.activa && demanda?.activa;
      limpiarConversacion(false, conservar);
      epoch = conversationEpoch;
    }
    renovarAccionesCuenta();
    if (respuestaLocal) {
      // La llave, el alias y los demás detalles escritos durante la configuración nunca se reproducen.
      const etiqueta = respuestaLocal.flujo === 'demanda' ? 'Expediente de práctica' : conLlave ? 'Llave de acceso' : options.archivo !== undefined ? 'Archivo de acceso'
        : respuestaLocal.ocultarPregunta || (enCuenta && !options.accountAction && !abreMenu && !creaCuenta) ? 'Mi cuenta' : clean;
      if (questionInput.value.trim() === clean) questionInput.value = '';
      renderLocalResponse(respuestaLocal, mostrar(etiqueta));
      return;
    }
    if (options.intencion) onboarding?.cancelar();
    const local = await (await cargarControlador()).responder(clean);
    if (epoch !== conversationEpoch) return;
    if (local) {
      if (!normalizeDraftBlocks(local.bloques)) {
        accionesTramite?.limpiar();
        renovarAccionesTramite();
      }
      renderLocalResponse(local, mostrar(clean));
      if (local.nombreEscrito && local.bloques) {
        // Un fallo de la cuenta opcional no debe ocultar el borrador que ya se puede descargar.
        let oferta;
        try { oferta = await onboarding?.ofrecerNombreEscrito(local.nombreEscrito); } catch { /* Seguir editando. */ }
        if (oferta && epoch === conversationEpoch) {
          appendPlainText(references.answerText,oferta.texto);
          renderAccountActions(references.answerText,oferta.acciones);
        }
      }
      return;
    }
    if (enCuenta && !options.intencion) {
      if (questionInput.value.trim() === clean) questionInput.value = '';
      renderLocalResponse({flujo:'cuenta',texto:'Puedes seguir con tu escrito o enviar una consulta jurídica sin datos personales.'}, mostrar('Mi cuenta'));
      return;
    }
    renovarAccionesTramite();
    accionesTramite?.limpiar();
    mostrar(clean);
    questionInput.placeholder = indicacionGeneral;
    if (clean.length > 650) {
      showLocalError(references, 'La orientación jurídica admite mensajes de hasta 650 caracteres. Recorta el texto y vuelve a enviarlo.');
      references.responseKind.textContent = 'Mensaje demasiado largo';
      return;
    }
    await requestQuestion(clean, references);
  } catch {
    if (epoch === conversationEpoch) {
      if (!references) mostrar('Mensaje');
      showLocalError(references, 'No se pudo procesar el mensaje. Puedes intentarlo de nuevo.');
    }
  } finally {
    if (epoch === conversationEpoch) {
      routingTurn = false;
      if (!activeQuestionController) setQuestionBusy(false);
    }
  }
}

accountOpen.addEventListener('click', () => sendTurn('Mi cuenta'));
accountKeyFile.addEventListener('change', async () => {
  const archivo = accountKeyFile.files?.[0];
  accountKeyFile.value = '';
  if (!archivo) return;
  const epoch = conversationEpoch, revision = accountRevision;
  let contenido = '';
  try { if (archivo.size <= 1024) contenido = await archivo.text(); } catch { /* Mostrar el aviso de archivo inválido. */ }
  if (epoch === conversationEpoch && revision === accountRevision) sendTurn('Archivo de acceso',{archivo:contenido});
});

questionInput.addEventListener('paste', event => {
  const texto = event.clipboardData?.getData('text/plain') || '';
  if (marcadorLlave.test(texto)) {
    event.preventDefault();
    sendTurn(texto);
  }
});

function submitComposer() {
  const question = questionInput.value.trim();
  if (!question) {
    questionError.hidden = false;
    questionInput.setAttribute('aria-invalid', 'true');
    questionInput.setAttribute('aria-describedby', 'question-error question-privacy');
    questionInput.focus();
    return;
  }
  if (!routingTurn && !activeQuestionController && replacingQuestion && successfulTurns.at(-1)?.pregunta === lastQuestion) {
    successfulTurns.pop();
  }
  replacingQuestion = false;
  sendTurn(question);
}

if (questionComposer instanceof HTMLFormElement) {
  questionComposer.addEventListener('submit', event => {
    event.preventDefault();
    submitComposer();
  });
} else {
  sendQuestionButton.addEventListener('click', submitComposer);
}
for (const button of questionSuggestions) {
  button.addEventListener('click', () => sendTurn(button.textContent.trim()));
}
questionInput.addEventListener('input', () => {
  questionError.hidden = true;
  questionInput.removeAttribute('aria-invalid');
  questionInput.setAttribute('aria-describedby', 'question-privacy');
});
questionInput.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  submitComposer();
});

function limpiarConversacion(cancelarCuenta = true, conservarDemanda = false) {
  if (!conservarDemanda) {
    demanda?.reiniciar();
    protegerEntrevista = false;
  }
  guardarTrasAbrirCuenta = false;
  if (cancelarCuenta) onboarding?.cancelar();
  accionesTramite?.limpiar();
  accountKeyFile.value = '';
  accountRevision += 1;
  caseActionRevision += 1;
  conversationEpoch += 1;
  routingTurn = false;
  if (activeQuestionTimer) clearTimeout(activeQuestionTimer);
  activeQuestionController?.abort();
  activeQuestionController = undefined;
  activeQuestionTimer = undefined;
  successfulTurns = [];
  questionInput.placeholder = indicacionGeneral;
  draftRevision += 1;
  controladorLocal?.reiniciar();
  currentTurn.replaceChildren();
  previousTurns.replaceChildren();
  turnHistory.hidden = true;
  turnHistory.open = false;
  lastQuestion = '';
  if (submittedText) submittedText.textContent = '';
  replacingQuestion = false;
  chatThread.hidden = true;
  if (continueQuestionLink) continueQuestionLink.hidden = true;
  questionInput.value = '';
  setQuestionBusy(false);
  resetThreadView();
  questionStatus.textContent = 'Conversación borrada de esta pantalla.';
  if (!dialogo || dialogo.open) questionInput.focus({ preventScroll: true });
}
clearChatButton.addEventListener('click', () => limpiarConversacion());

function openIntent(intent, updateLocation = false) {
  if (!intentosEnlace[intent]) return;
  if (updateLocation) {
    const hash = '#' + intent;
    if (location.hash !== hash) history.pushState(null, '', hash);
  }
  questionInput.focus({ preventScroll: true });
  sendTurn(intentosEnlace[intent], {intencion:true});
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const intent = link.getAttribute('href').slice(1);
  if (!intentosEnlace[intent]) return;
  event.preventDefault();
  openIntent(intent, true);
});

function startLocationIntent() {
  const intent = location.hash.slice(1);
  if (!intentosEnlace[intent] || lastLocationIntentUrl === location.href) return;
  lastLocationIntentUrl = location.href;
  openIntent(intent);
}

resetThreadView();
if (!dialogo) {
  window.addEventListener('hashchange', startLocationIntent);
  window.addEventListener('popstate', startLocationIntent);
  startLocationIntent();
}
