export const ENTIDADES = Object.freeze([
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas',
  'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México',
  'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit',
  'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí',
  'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán',
  'Zacatecas'
]);
const ENTIDADES_SET = new Set(ENTIDADES);
const TEXTO_EXPORTABLE = /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;

export function fechaLocalISO(ahora = new Date()) {
  const local = new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function analizarFechaISO(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1900 || year > 9999) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

export function formatearFechaISO(value) {
  const date = analizarFechaISO(value);
  if (!date) throw new TypeError('La fecha no es válida.');
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

export function validarDatos(entrada, hoy = fechaLocalISO()) {
  const datos = {
    oficina: typeof entrada?.oficina === 'string' ? entrada.oficina.trim() : '',
    entidad: typeof entrada?.entidad === 'string' ? entrada.entidad.trim() : '',
    municipio: typeof entrada?.municipio === 'string' ? entrada.municipio.trim() : '',
    folio: typeof entrada?.folio === 'string' ? entrada.folio.trim() : '',
    fecha: typeof entrada?.fecha === 'string' ? entrada.fecha.trim() : '',
    solicitud: typeof entrada?.solicitud === 'string' ? entrada.solicitud.trim() : ''
  };
  const errores = {};

  if (datos.oficina.length < 2 || datos.oficina.length > 160) {
    errores.oficina = 'Escribe el nombre de la oficina, de 2 a 160 caracteres.';
  } else if (TEXTO_EXPORTABLE.test(datos.oficina)) {
    errores.oficina = 'Quita los caracteres de control que no se pueden exportar.';
  }
  if (!ENTIDADES_SET.has(datos.entidad)) errores.entidad = 'Selecciona una entidad federativa.';
  if (datos.municipio.length > 100) {
    errores.municipio = 'El municipio o localidad no puede superar 100 caracteres.';
  } else if (TEXTO_EXPORTABLE.test(datos.municipio)) {
    errores.municipio = 'Quita los caracteres de control que no se pueden exportar.';
  }
  if (datos.folio.length < 2 || datos.folio.length > 100) {
    errores.folio = 'Escribe el folio, de 2 a 100 caracteres.';
  } else if (TEXTO_EXPORTABLE.test(datos.folio)) {
    errores.folio = 'Quita los caracteres de control que no se pueden exportar.';
  }
  const fecha = analizarFechaISO(datos.fecha);
  if (!fecha) {
    errores.fecha = 'Escribe una fecha de calendario válida.';
  } else if (datos.fecha > hoy) {
    errores.fecha = 'La fecha de presentación no puede ser posterior a hoy.';
  }
  if (datos.solicitud.length < 12 || datos.solicitud.length > 1600) {
    errores.solicitud = 'Describe lo que solicitas, de 12 a 1,600 caracteres.';
  } else if (TEXTO_EXPORTABLE.test(datos.solicitud)) {
    errores.solicitud = 'Quita los caracteres de control que no se pueden exportar.';
  }

  return { valido: Object.keys(errores).length === 0, errores, datos };
}

export function ejemploFicticio() {
  return {
    oficina: 'Oficina ficticia de seguimiento de trámites',
    entidad: 'Jalisco',
    municipio: 'Localidad de ejemplo',
    folio: 'DEMO-JAL-2026-0042',
    fecha: '2026-12-03',
    solicitud: 'Solicito que me informen el estado actual del trámite y si hace falta algún dato o acción de mi parte para continuar.'
  };
}

export function construirBloques(datos) {
  return [
    {
      tipo: 'aviso',
      texto: 'BORRADOR EDITABLE. Revisa la oficina, el folio, la fecha y el texto antes de usarlo. Esta página no presenta el escrito ante ninguna institución.'
    },
    { tipo: 'titulo', texto: 'Solicitud de información sobre el estado de mi trámite' },
    { tipo: 'normal', texto: 'Dirigido a: ' + datos.oficina },
    {
      tipo: 'normal',
      texto: 'Entidad federativa indicada: ' + datos.entidad +
        (datos.municipio ? '\nMunicipio o localidad indicada: ' + datos.municipio : '')
    },
    { tipo: 'normal', texto: 'Folio indicado: ' + datos.folio },
    { tipo: 'normal', texto: 'Fecha de presentación indicada: ' + formatearFechaISO(datos.fecha) },
    { tipo: 'normal', texto: 'A quien corresponda:' },
    { tipo: 'normal', texto: 'Solicito información sobre el estado del trámite identificado con el folio indicado. Mi solicitud concreta es:\n' + datos.solicitud },
    { tipo: 'normal', texto: 'Atentamente,' },
    { tipo: 'normal', texto: 'Nombre y firma: ______________________________' }
  ];
}

function leerFormulario(form) {
  return {
    oficina: form.querySelector('#oficina').value,
    entidad: form.querySelector('#entidad').value,
    municipio: form.querySelector('#municipio').value,
    folio: form.querySelector('#folio').value,
    fecha: form.querySelector('#fecha').value,
    solicitud: form.querySelector('#solicitud').value
  };
}

function iniciarFormulario(doc) {
  const form = doc.querySelector('#escrito-form');
  if (!form) return;

  const campos = {
    oficina: doc.querySelector('#oficina'),
    entidad: doc.querySelector('#entidad'),
    municipio: doc.querySelector('#municipio'),
    folio: doc.querySelector('#folio'),
    fecha: doc.querySelector('#fecha'),
    solicitud: doc.querySelector('#solicitud')
  };
  const estado = doc.querySelector('#estado-formulario');
  const previewSection = doc.querySelector('#vista-previa-seccion');
  const previewHeading = doc.querySelector('#vista-heading');
  const preview = doc.querySelector('#documento-previo');
  const downloads = doc.querySelector('#descargas');
  const downloadStatus = doc.querySelector('#estado-descarga');
  const confirmReview = doc.querySelector('#confirmar-revision');
  const downloadButtons = [
    [doc.querySelector('#descargar-word'), 'docx'],
    [doc.querySelector('#descargar-pdf'), 'pdf']
  ];
  let reviewedSnapshot = null;
  let exporting = false;

  doc.querySelector('#fecha').max = fechaLocalISO();

  function setStatus(target, message, error = false) {
    target.textContent = message;
    if (error) target.dataset.state = 'error';
    else target.removeAttribute('data-state');
  }

  function clearErrors() {
    for (const [key, field] of Object.entries(campos)) {
      field.removeAttribute('aria-invalid');
      const error = doc.querySelector('#' + key + '-error');
      error.textContent = '';
      error.hidden = true;
    }
  }

  function invalidateReview() {
    const hadReview = reviewedSnapshot !== null || !previewSection.hidden;
    reviewedSnapshot = null;
    confirmReview.checked = false;
    previewSection.hidden = true;
    downloads.hidden = true;
    downloadStatus.textContent = '';
    updateDownloadButtons();
    if (hadReview) setStatus(estado, 'Los datos cambiaron. Revisa el borrador otra vez antes de descargarlo.');
  }

  function updateDownloadButtons() {
    const enabled = Boolean(reviewedSnapshot && confirmReview.checked && !exporting);
    for (const [button] of downloadButtons) button.disabled = !enabled;
  }

  function mostrarError(key, message) {
    const field = campos[key];
    const error = doc.querySelector('#' + key + '-error');
    field.setAttribute('aria-invalid', 'true');
    error.textContent = message;
    error.hidden = false;
  }

  function renderizarVista(bloques) {
    preview.replaceChildren();
    for (const bloque of bloques) {
      const element = doc.createElement(bloque.tipo === 'titulo' ? 'h3' : 'p');
      if (bloque.tipo === 'aviso') element.className = 'document-notice';
      element.textContent = bloque.texto;
      preview.append(element);
    }
  }

  function revisar() {
    clearErrors();
    const resultado = validarDatos(leerFormulario(form));
    if (!resultado.valido) {
      reviewedSnapshot = null;
      confirmReview.checked = false;
      previewSection.hidden = true;
      downloads.hidden = true;
      updateDownloadButtons();
      for (const [key, message] of Object.entries(resultado.errores)) mostrarError(key, message);
      setStatus(estado, 'Revisa los campos marcados antes de continuar.', true);
      const firstInvalid = Object.keys(resultado.errores)[0];
      campos[firstInvalid].focus();
      return;
    }

    const bloques = construirBloques(resultado.datos);
    renderizarVista(bloques);
    reviewedSnapshot = Object.freeze({
      bloques: Object.freeze(bloques.map(bloque => Object.freeze({ ...bloque })))
    });
    confirmReview.checked = false;
    previewSection.hidden = false;
    downloads.hidden = false;
    updateDownloadButtons();
    downloadStatus.textContent = 'Confirma que revisaste la vista previa para habilitar las descargas.';
    setStatus(estado, 'La vista previa está lista. Comprueba los datos antes de habilitar los archivos.');
    previewHeading.focus();
  }

  function cargarEjemplo() {
    const ejemplo = ejemploFicticio();
    for (const [key, field] of Object.entries(campos)) field.value = ejemplo[key];
    clearErrors();
    invalidateReview();
    setStatus(estado, 'Ejemplo ficticio cargado. Revisa y modifica los datos antes de descargarlo.');
    doc.querySelector('#oficina').focus();
  }

  function restablecer() {
    form.reset();
    clearErrors();
    invalidateReview();
    setStatus(estado, 'Se borraron los datos de esta página.');
    doc.querySelector('#oficina').focus();
  }

  function editar() {
    invalidateReview();
    setStatus(estado, 'Edita los datos y revisa de nuevo el borrador.');
    doc.querySelector('#oficina').focus();
  }

  async function descargar(formato) {
    const snapshot = reviewedSnapshot;
    if (!snapshot || !confirmReview.checked || exporting) return;
    exporting = true;
    updateDownloadButtons();
    setStatus(downloadStatus, 'Preparando el archivo…');

    try {
      const { exportarEscrito } = await import('./motor.js');
      if (typeof exportarEscrito !== 'function') throw new TypeError('No se pudo cargar el generador.');
      const blob = await exportarEscrito(formato, snapshot.bloques.map(bloque => ({ ...bloque })));
      if (reviewedSnapshot !== snapshot || !confirmReview.checked) {
        setStatus(downloadStatus, 'Los datos cambiaron durante la preparación. Revisa el borrador antes de volver a descargar.');
        return;
      }
      if (!(blob instanceof Blob)) throw new TypeError('El generador no devolvió un archivo.');
      const url = URL.createObjectURL(blob);
      const link = doc.createElement('a');
      link.href = url;
      link.download = formato === 'docx' ? 'borrador-tramite.docx' : 'borrador-tramite.pdf';
      link.hidden = true;
      link.setAttribute('aria-hidden', 'true');
      link.tabIndex = -1;
      doc.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      setStatus(downloadStatus, formato === 'docx' ? 'Descarga de Word iniciada.' : 'Descarga de PDF iniciada.');
    } catch {
      setStatus(downloadStatus, 'No se pudo generar el archivo. El borrador sigue en esta página; vuelve a intentarlo.', true);
    } finally {
      exporting = false;
      updateDownloadButtons();
    }
  }

  for (const field of Object.values(campos)) {
    field.addEventListener('input', invalidateReview);
    field.addEventListener('change', invalidateReview);
  }
  form.addEventListener('submit', event => event.preventDefault());
  doc.querySelector('#cargar-ejemplo').addEventListener('click', cargarEjemplo);
  doc.querySelector('#revisar').addEventListener('click', revisar);
  doc.querySelector('#restablecer').addEventListener('click', restablecer);
  doc.querySelector('#editar').addEventListener('click', editar);
  confirmReview.addEventListener('change', () => {
    updateDownloadButtons();
    if (reviewedSnapshot && confirmReview.checked) {
      setStatus(downloadStatus, 'Revisión confirmada. Puedes descargar cualquiera de los dos formatos.');
    } else if (reviewedSnapshot) {
      setStatus(downloadStatus, 'Confirma que revisaste la vista previa para habilitar las descargas.');
    }
  });
  for (const [button, formato] of downloadButtons) {
    button.addEventListener('click', () => descargar(formato));
  }
}

if (typeof document !== 'undefined') iniciarFormulario(document);
