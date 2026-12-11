const titulo = document.querySelector('#asunto');
const cuerpo = document.querySelector('#cuerpo');
const botones = Array.from(document.querySelectorAll('[data-formato]'));
const aviso = document.querySelector('.aviso-doc');

async function descargar(formato) {
  if (!cuerpo.value.trim()) {
    aviso.textContent = 'Escribe el texto de la solicitud antes de descargarla.';
    cuerpo.focus();
    return;
  }
  const parrafos = cuerpo.value.trim().split(/\n\s*\n/u);
  const bloques = parrafos.map(texto => ({ tipo: 'normal', texto }));
  if (titulo.value.trim()) bloques.unshift({ tipo: 'titulo', texto: titulo.value.trim() });
  for (const boton of botones) boton.disabled = true;
  aviso.textContent = 'Preparando el documento…';
  try {
    const { exportarEscrito } = await import('/escrito/crear/motor.js');
    const archivo = await exportarEscrito(formato, bloques);
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'Solicitud de seguimiento.' + formato;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    aviso.textContent = 'Archivo preparado. Revisa las descargas de tu navegador.';
  } catch {
    aviso.textContent = 'Hubo un problema al preparar el archivo. Tu texto sigue aquí. Intenta otra vez.';
  } finally {
    for (const boton of botones) boton.disabled = false;
  }
}
for (const boton of botones) boton.addEventListener('click', () => descargar(boton.dataset.formato));
