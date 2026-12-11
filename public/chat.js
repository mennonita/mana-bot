const buttons = document.querySelectorAll('[data-case]');
const panel = document.querySelector('#conversation');
const extra = document.querySelector('#extra');
const explain = document.querySelector('#explain');
const result = document.querySelector('#result');
const sourcePanel = document.querySelector('#response-sources');
const sourceList = document.querySelector('#sources-list');
const questionForm = document.querySelector('#question-form');
const questionInput = document.querySelector('#question-input');
const sendQuestionButton = document.querySelector('#send-question');
const clearChatButton = document.querySelector('#clear-chat');
const questionStatus = document.querySelector('#question-status');
const chatThread = document.querySelector('#chat-thread');
const conversationLabel = document.querySelector('#conversation-label');
const continueQuestionLink = document.querySelector('#continue-question');
const officialSources = {
  detencion: {
    'cnpp-113': { url: 'https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPP.pdf#page=32', jurisdiccion: 'MX' },
    'defensoria-jal': { url: 'https://misprogramas.jalisco.gob.mx/programas/panel/programa/229', jurisdiccion: 'JAL' }
  },
  cobro: {
    'fiscalia-jal': { url: 'https://fiscaliaanticorrupcion.jalisco.gob.mx/denuncia', jurisdiccion: 'JAL' },
    'cedhj-queja': { url: 'https://cedhj.org.mx/formulario_queja', jurisdiccion: 'JAL' }
  },
  violencia: {
    'cjm-servicios': { url: 'https://redcjm.jalisco.gob.mx/paginared_servicios', jurisdiccion: 'JAL' },
    'cjm-sedes': { url: 'https://redcjm.jalisco.gob.mx/paginared_sedes', jurisdiccion: 'JAL' }
  }
};
let activeCase = 'detencion';
let pending;
let successfulTurns = [];
let activeQuestionController;
let activeQuestionTimer;
let aiChatAvailable = false;

document.querySelector('#about').onclick = () => document.querySelector('dialog').showModal();

function clearOutput() {
  result.textContent = '';
  sourceList.replaceChildren();
  sourcePanel.hidden = true;
}

function renderSources(sources, caseId) {
  const allowed = officialSources[caseId] || {};
  if (!Array.isArray(sources) || sources.length !== 2 || new Set(sources.map(source => source?.id)).size !== 2) return false;
  const nodes = [];
  for (const source of sources) {
    const expected = allowed[source?.id];
    const canonicalUrl = expected?.url;
    let url;
    try {
      url = new URL(source.url);
    } catch {
      return false;
    }
    if (typeof source?.titulo !== 'string' || !source.titulo.trim() || !canonicalUrl || url.protocol !== 'https:' || url.href !== canonicalUrl || url.username || url.password || source.jurisdiccion !== expected.jurisdiccion) return false;
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = url.href;
    link.rel = 'noreferrer';
    link.textContent = source.titulo;
    const jurisdiction = document.createElement('span');
    jurisdiction.className = 'source-jurisdiction';
    jurisdiction.textContent = expected.jurisdiccion === 'MX' ? 'México' : 'Jalisco';
    item.append(link, jurisdiction);
    nodes.push(item);
  }
  sourceList.replaceChildren(...nodes);
  sourcePanel.hidden = false;
  return true;
}


function showQuestionChat() {
  panel.classList.add('chat-mode');
  panel.setAttribute('aria-label', 'Conversación de orientación');
  conversationLabel.textContent = 'Conversación de orientación';
  for (const article of panel.querySelectorAll('article[id]')) article.hidden = true;
  extra.hidden = true;
  chatThread.hidden = false;
  continueQuestionLink.hidden = false;
}

function showExampleMode() {
  panel.classList.remove('chat-mode');
  panel.setAttribute('aria-label', 'Conversación de ejemplo');
  conversationLabel.textContent = 'Ejemplo preparado';
  chatThread.hidden = true;
  continueQuestionLink.hidden = true;
  for (const article of panel.querySelectorAll('article[id]')) article.hidden = article.id !== activeCase;
  extra.hidden = !aiChatAvailable;
}

function scrollQuestionTurnIntoView(turn) {
  if (window.matchMedia('(max-width: 760px)').matches) {
    requestAnimationFrame(() => turn.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
}

continueQuestionLink.addEventListener('click', () => {
  questionInput.focus({ preventScroll: true });
});

function setQuestionBusy(busy) {
  questionForm.setAttribute('aria-busy', String(busy));
  sendQuestionButton.disabled = busy;
  for (const button of chatThread.querySelectorAll('.retry-turn')) button.disabled = busy;
}

function createQuestionTurn(question) {
  const turn = document.createElement('article');
  turn.className = 'chat-turn';

  const user = document.createElement('div');
  user.className = 'chat-question';
  const userLabel = document.createElement('strong');
  userLabel.textContent = 'Tú';
  const userText = document.createElement('p');
  userText.textContent = question;
  user.append(userLabel, userText);

  const response = document.createElement('div');
  response.className = 'chat-response';
  const responseHeader = document.createElement('div');
  responseHeader.className = 'chat-response-header';
  const botLabel = document.createElement('strong');
  botLabel.textContent = 'Maña Bot';
  const responseKind = document.createElement('span');
  responseKind.textContent = 'Orientación general';
  responseHeader.append(botLabel, responseKind);

  const answerText = document.createElement('div');
  answerText.className = 'chat-answer is-pending';
  answerText.textContent = 'Buscando en fuentes oficiales…';
  const sourcePanel = document.createElement('section');
  sourcePanel.className = 'chat-sources';
  sourcePanel.hidden = true;
  const sourceHeading = document.createElement('h4');
  sourceHeading.textContent = 'Fuentes';
  const sourceItems = document.createElement('ul');
  sourcePanel.append(sourceHeading, sourceItems);
  response.append(responseHeader, answerText, sourcePanel);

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
  chatThread.append(turn);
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

function appendCitationText(target, text, sources) {
  const citationPattern = /\[(\d+)\]/g;
  let cursor = 0;
  let match;
  while ((match = citationPattern.exec(text)) !== null) {
    target.append(document.createTextNode(text.slice(cursor, match.index)));
    const source = sources[Number(match[1]) - 1];
    if (source) {
      const link = document.createElement('a');
      link.href = source.url;
      link.rel = 'noreferrer';
      link.className = 'inline-citation';
      link.textContent = match[0];
      link.setAttribute('aria-label', 'Fuente ' + match[1] + ': ' + source.titulo);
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

async function requestQuestion(question, references) {
  if (activeQuestionController) return;
  const controller = new AbortController();
  const focusWasInComposer = document.activeElement === questionInput ||
    document.activeElement === sendQuestionButton ||
    document.activeElement?.classList?.contains('retry-turn');
  activeQuestionController = controller;
  const timer = setTimeout(() => controller.abort(), 90000);
  activeQuestionTimer = timer;
  references.answerText.textContent = 'Buscando en fuentes oficiales…';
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
      body: JSON.stringify({ pregunta: question.slice(0, 650), historial }),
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

    const sources = normalizeResponseSources(answer.fuentes);
    references.answerText.replaceChildren();
    references.answerText.classList.remove('is-pending');
    appendTextWithCitations(references.answerText, texto, sources);
    references.responseKind.textContent = answer.tipo === 'aclaracion' ? 'Pregunta para aclarar' : 'Orientación general';

    references.sourceItems.replaceChildren();
    sources.forEach(source => {
      if (!source) return;
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = source.url;
      link.rel = 'noreferrer';
      link.textContent = source.titulo;
      item.append(link);
      references.sourceItems.append(item);
    });
    references.sourcePanel.hidden = !sources.some(Boolean);
    references.turnStatus.textContent = '';
    successfulTurns.push({ pregunta: question.slice(0, 650), respuesta: texto.slice(0, 1600) });
    if (questionInput.value.trim() === question) questionInput.value = '';
    questionStatus.textContent = answer.tipo === 'aclaracion'
      ? 'Maña Bot necesita un dato adicional. Responde en el campo para continuar.'
      : 'Respuesta lista. Puedes hacer otra pregunta.';
    scrollQuestionTurnIntoView(references.turn);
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
    references.turnStatus.textContent = message + ' Puedes intentarlo de nuevo o editar la pregunta.';
    references.retry.hidden = false;
    questionStatus.textContent = message + ' Puedes intentarlo de nuevo o escribir otra pregunta.';
  } finally {
    clearTimeout(timer);
    if (activeQuestionController === controller) {
      activeQuestionController = undefined;
      if (activeQuestionTimer === timer) activeQuestionTimer = undefined;
      setQuestionBusy(false);
      if (focusWasInComposer && document.activeElement === document.body) {
        questionInput.focus({ preventScroll: true });
      }
    }
  }
}

questionForm.addEventListener('submit', event => {
  event.preventDefault();
  if (activeQuestionController) return;
  const question = questionInput.value.trim().slice(0, 650);
  if (!question) {
    questionStatus.textContent = 'Escribe una pregunta antes de enviarla.';
    questionInput.focus();
    return;
  }
  const references = createQuestionTurn(question);
  showQuestionChat();
  scrollQuestionTurnIntoView(references.turn);
  requestQuestion(question, references);
});

clearChatButton.addEventListener('click', () => {
  if (activeQuestionTimer) clearTimeout(activeQuestionTimer);
  activeQuestionController?.abort();
  activeQuestionController = undefined;
  activeQuestionTimer = undefined;
  successfulTurns = [];
  chatThread.replaceChildren();
  chatThread.hidden = true;
  continueQuestionLink.hidden = true;
  questionInput.value = '';
  setQuestionBusy(false);
  showExampleMode();
  questionStatus.textContent = 'Conversación borrada de esta pantalla.';
  questionInput.focus({ preventScroll: true });
});

for (const button of buttons) {
  button.addEventListener('click', () => {
    pending?.abort();
    pending = undefined;
    activeCase = button.dataset.case;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    showExampleMode();
    clearOutput();
    explain.disabled = false;
    panel.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 760px)').matches) panel.scrollIntoView({ block: 'start' });
  });
}

async function checkAvailability() {
  if (!['https:', 'http:'].includes(location.protocol)) return;
  try {
    const response = await fetch('/api/status');
    if (response.ok && (await response.json()).enabled === true) {
      aiChatAvailable = true;
      if (!panel.classList.contains('chat-mode')) extra.hidden = false;
    }
  } catch {
    // Los ejemplos y canales de ayuda se cargan directamente del HTML.
  }
}

explain.addEventListener('click', async () => {
  const controller = new AbortController();
  pending = controller;
  const timer = setTimeout(() => controller.abort(), 14000);
  explain.disabled = true;
  clearOutput();
  result.textContent = 'Buscando en las fuentes oficiales…';
  try {
    const caseId = activeCase;
    const request = () => fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caseId }),
      signal: controller.signal
    });
    let response = await request();
    while (response.status === 202 && !controller.signal.aborted) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      response = await request();
    }
    const answer = await response.json();
    const usarFichas = response.status === 503 && answer.modo === 'fichas';
    if ((!response.ok && !usarFichas) || response.status === 202) throw new Error();
    if (pending === controller && answer.text && renderSources(answer.sources, caseId)) {
      result.textContent = usarFichas ? 'Las fichas oficiales indican lo siguiente.\n\n' + answer.text : answer.text;
    } else if (pending === controller) {
      clearOutput();
      result.textContent = 'No pude verificar las dos fuentes oficiales. Revisa el ejemplo preparado y sus fuentes.';
    }
  } catch {
    if (pending === controller) {
      clearOutput();
      result.textContent = 'La explicación con IA o sus fuentes no están disponibles. Revisa el ejemplo preparado y sus fuentes.';
    }
  } finally {
    clearTimeout(timer);
    if (pending === controller) explain.disabled = false;
  }
});

checkAvailability();
