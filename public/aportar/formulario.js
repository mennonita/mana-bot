import { opciones } from './catalogo.js';

const form = document.querySelector('#aporte');
const submit = form.querySelector('[type="submit"]');
const message = document.querySelector('#mensaje');
for (const [name, items] of Object.entries(opciones)) {
  const select = form.elements[name];
  select.add(new Option('Elige una opción', ''));
  for (const item of items) select.add(new Option(item, item));
}
submit.disabled = false;
const submissionId = crypto.randomUUID();
form.addEventListener('submit', async event => {
  event.preventDefault();
  submit.disabled = true;
  message.textContent = 'Enviando…';
  try {
    const fields = Object.fromEntries(new FormData(form));
    const response = await fetch('/api/aportes', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...fields, folio: submissionId })
    });
    if (!response.ok) throw Error();
    document.querySelector('#folio').textContent = submissionId;
    document.querySelector('#confirmacion').hidden = false;
    form.hidden = true;
    message.textContent = '';
  } catch { message.textContent = 'No pudimos confirmar la recepción. Vuelve a intentar.'; }
  finally { submit.disabled = false; }
});
document.querySelector('#borrar').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const msg = document.querySelector('#aviso-retiro');
  try {
    const response = await fetch('/api/retirar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folio: form.elements.folio.value.trim() })
    });
    msg.textContent = response.ok ? 'Si existía un aporte con ese folio, ya fue retirado.' : 'Revisa el folio e intenta de nuevo.';
  } catch { msg.textContent = 'No pudimos conectar. Vuelve a intentar.'; }
});
