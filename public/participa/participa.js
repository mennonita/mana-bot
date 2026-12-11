import { opciones } from '/aportar/catalogo.js';

const elemento = id => document.getElementById(id);
const captura = elemento('captura');
const revision = elemento('revision');
const resultado = elemento('resultado');
const confirmar = elemento('confirmar');
const corregir = elemento('corregir');
const solicitud = elemento('solicitud');
const retiro = elemento('confirmacion-retiro');
const retirar = elemento('retirar-ahora');
const cancelar = elemento('cancelar');
const resultadoRetiro = elemento('resultado-retiro');
const etiquetas = { estado:'Entidad o ámbito', materia:'Materia', barrera:'Traba', alternativa:'Alternativa' };
let propuesta;
let folioRetiro;
const generarFolio = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
};
for (const [campo, valores] of Object.entries(opciones)) {
  for (const valor of valores) captura.elements[campo].add(new Option(valor, valor));
}

captura.addEventListener('submit', evento => {
  evento.preventDefault();
  propuesta = {...Object.fromEntries(new FormData(captura)), folio:generarFolio()};
  const lista = revision.querySelector('dl');
  lista.replaceChildren();
  for (const [campo, etiqueta] of Object.entries(etiquetas)) {
    const termino = document.createElement('dt');
    const valor = document.createElement('dd');
    termino.textContent = etiqueta;
    valor.textContent = propuesta[campo];
    lista.append(termino, valor);
  }
  resultado.textContent = '';
  captura.hidden = true;
  revision.hidden = false;
  revision.focus();
});

corregir.addEventListener('click', () => {
  revision.hidden = true;
  captura.hidden = false;
  resultado.textContent = '';
  captura.elements.estado.focus();
});

async function enviar(ruta, datos) {
  const respuesta = await fetch(ruta, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(datos)
  });
  if (!respuesta.ok || !respuesta.headers.get('content-type')?.includes('application/json')) throw new Error('No confirmado');
  const resultado = await respuesta.json();
  if (!resultado.ok) throw new Error('No confirmado');
  return respuesta.status;
}

confirmar.addEventListener('click', async () => {
  confirmar.disabled = corregir.disabled = true;
  resultado.textContent = 'Enviando…';
  try {
    await enviar('/api/aportes', propuesta);
    resultado.textContent = 'Aportación pendiente de revisión. Guarda tu folio para poder retirarla: ' + propuesta.folio;
    revision.hidden = true;
    captura.reset();
    captura.hidden = false;
    resultado.tabIndex = -1;
    resultado.focus();
  } catch {
    resultado.textContent = 'No pudimos confirmar el envío. Puedes volver a intentarlo con el mismo folio.';
  } finally {
    confirmar.disabled = corregir.disabled = false;
  }
});

solicitud.addEventListener('submit', evento => {
  evento.preventDefault();
  folioRetiro = solicitud.elements.folio.value.trim().toLowerCase();
  elemento('folio-preview').textContent = folioRetiro;
  resultadoRetiro.textContent = '';
  solicitud.hidden = true;
  retiro.hidden = false;
  retiro.focus();
});

cancelar.addEventListener('click', () => {
  retiro.hidden = true;
  solicitud.hidden = false;
  resultadoRetiro.textContent = '';
  solicitud.elements.folio.focus();
});

retirar.addEventListener('click', async () => {
  retirar.disabled = cancelar.disabled = true;
  resultadoRetiro.textContent = 'Enviando solicitud…';
  try {
    const estado = await enviar('/api/retirar', {folio:folioRetiro});
    if (estado === 202) {
      resultadoRetiro.textContent = 'La solicitud quedó registrada y la eliminación sigue pendiente. Conserva el folio. Puedes volver a comprobar el retiro.';
    } else {
      resultadoRetiro.textContent = 'Si existía una aportación con ese folio, quedó retirada.';
      solicitud.reset();
      retiro.hidden = true;
      solicitud.hidden = false;
      resultadoRetiro.tabIndex = -1;
      resultadoRetiro.focus();
    }
  } catch {
    resultadoRetiro.textContent = 'No pudimos confirmar el retiro. Puedes volver a intentarlo con el mismo folio.';
  } finally {
    retirar.disabled = cancelar.disabled = false;
  }
});
