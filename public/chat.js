const buttons = document.querySelectorAll('[data-case]');
const panel = document.querySelector('#conversation');
const extra = document.querySelector('#extra');
const explain = document.querySelector('#explain');
const result = document.querySelector('#result');
const sourcePanel = document.querySelector('#response-sources');
const sourceList = document.querySelector('#sources-list');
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

for (const button of buttons) {
  button.addEventListener('click', () => {
    pending?.abort();
    pending = undefined;
    activeCase = button.dataset.case;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    for (const article of panel.querySelectorAll('article')) article.hidden = article.id !== activeCase;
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
    if (response.ok && (await response.json()).enabled === true) extra.hidden = false;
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
    if (!response.ok || response.status === 202) throw new Error();
    const answer = await response.json();
    if (pending === controller && answer.text && renderSources(answer.sources, caseId)) {
      result.textContent = (answer.cached ? 'Explicación de IA guardada · ' : 'Explicación de IA generada ahora · ') + answer.text;
    } else if (pending === controller) {
      clearOutput();
      result.textContent = 'No se encontraron las dos fuentes oficiales esperadas. Puedes consultar el ejemplo preparado y sus fuentes.';
    }
  } catch {
    if (pending === controller) {
      clearOutput();
      result.textContent = 'La IA o las fuentes no están disponibles. Puedes consultar el ejemplo preparado y sus fuentes.';
    }
  } finally {
    clearTimeout(timer);
    if (pending === controller) explain.disabled = false;
  }
});

checkAvailability();
