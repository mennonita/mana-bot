const buttons = document.querySelectorAll('[data-case]');
const panel = document.querySelector('#conversation');
const extra = document.querySelector('#extra');
const explain = document.querySelector('#explain');
const result = document.querySelector('#result');
let activeCase = 'detencion';
let pending;

document.querySelector('#about').onclick = () => document.querySelector('dialog').showModal();

for (const button of buttons) {
  button.addEventListener('click', () => {
    pending?.abort();
    pending = undefined;
    activeCase = button.dataset.case;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    for (const article of panel.querySelectorAll('article')) article.hidden = article.id !== activeCase;
    result.textContent = '';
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
  result.textContent = 'Preparando una explicación…';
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
    if (pending === controller && answer.text) result.textContent = (answer.cached ? 'Explicación de IA guardada · ' : 'Explicación de IA generada ahora · ') + answer.text;
  } catch {
    if (pending === controller) result.textContent = 'La IA no está disponible. Puedes consultar el ejemplo preparado y sus fuentes.';
  } finally {
    clearTimeout(timer);
    if (pending === controller) explain.disabled = false;
  }
});

checkAvailability();
