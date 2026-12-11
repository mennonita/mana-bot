import { opciones } from './catalogo.js';

const nombres = {
  estado: 'entidad o ámbito',
  materia: 'materia',
  barrera: 'traba',
  alternativa: 'opción que propones investigar'
};

const sinonimos = {
  estado: {
    'Ciudad de México': ['CDMX', 'Distrito Federal', 'DF'],
    'Estado de México': ['Edomex', 'Estado de Mexico'],
    'Federal': ['ámbito federal', 'fuero federal', 'federación']
  },
  materia: {
    'Administrativa': ['administrativo', 'administrativa'],
    'Derechos humanos': ['derechos humanos', 'DDHH'],
    'Familiar': ['familia', 'derecho familiar'],
    'Laboral': ['trabajo', 'derecho laboral'],
    'Mercantil': ['comercial', 'derecho mercantil'],
    'Protección de niñas, niños y adolescentes': ['infancia', 'niñez', 'menores'],
    'Violencia de género': ['violencia de genero', 'violencia contra las mujeres']
  },
  barrera: {
    'Cobro informal': ['mordida', 'cobro por fuera', 'cobro indebido', 'me pidieron dinero'],
    'Presión para firmar': ['me presionaron para firmar', 'me obligan a firmar'],
    'Negativa a recibir un escrito': ['no reciben mi escrito', 'no quisieron recibir el escrito', 'rechazaron mi escrito'],
    'Falta de intérprete': ['no hay interprete', 'falta interprete'],
    'Negativa de asistencia jurídica': ['no me dan abogado', 'negaron asesoría jurídica', 'no hay defensor'],
    'Trámite sin respuesta': ['no contestan', 'no me responden', 'sin respuesta'],
    'Requisitos adicionales sin fundamento': ['requisitos extra', 'requisitos de más', 'requisitos adicionales'],
    'Amenazas o intimidación': ['me amenazaron', 'intimidación'],
    'Información contradictoria': ['me dieron información distinta', 'información diferente']
  },
  alternativa: {
    'Solicitar fundamento por escrito': ['pedir fundamento', 'que me expliquen por escrito', 'fundamento por escrito'],
    'Solicitar un acuse de recibo': ['acuse', 'pedir acuse', 'acuse de recibido'],
    'Consultar a la defensoría pública': ['defensoría pública', 'defensor publico', 'abogado de oficio'],
    'Acudir a servicios de atención a víctimas': ['atención a víctimas', 'centro de justicia para las mujeres'],
    'Consultar a una comisión de derechos humanos': ['comisión de derechos humanos', 'cedhj', 'cndh'],
    'Pedir asistencia de un intérprete': ['pedir interprete', 'asistencia de interprete'],
    'Acudir al órgano interno de control': ['órgano interno de control', 'contraloría'],
    'Consultar el procedimiento oficial': ['procedimiento oficial', 'revisar el trámite oficial'],
    'Evaluar una denuncia de corrupción': ['denuncia de corrupción', 'denunciar corrupción'],
    'Consultar medidas de protección': ['medidas de protección', 'pedir protección']
  }
};

const ejemplos = {
  estado: ['Ocurre en Jalisco', 'Es un asunto federal', 'Sucede en Ciudad de México'],
  materia: ['La materia es civil', 'Es un tema laboral', 'Se relaciona con derechos humanos'],
  barrera: ['Me pidieron un cobro informal', 'No han respondido el trámite', 'No quisieron recibir el escrito'],
  alternativa: ['Quiero investigar cómo pedir un acuse', 'Propongo consultar a la defensoría pública', 'Quiero solicitar el fundamento por escrito']
};

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const urgencia = /\b(?:emergencia|urgente|peligro|peligrosa|me amenaza|me amenazaron|arma|lesionad[oa]|violencia en curso|911|me quiere matar)\b/u;
const preguntaLegal = /\b(?:que hago|qué hago|puedo denunciar|debo denunciar|es legal|me pueden detener|me pueden quitar|como denuncio|cómo denuncio|que recurso|qué recurso|necesito un abogado|necesito asesor[ií]a)\b/iu;
const preguntaAyuda = /\b(?:que puedo compartir|qué puedo compartir|que datos|qué datos|como funciona|cómo funciona|que ejemplos|qué ejemplos|que opciones hay|qué opciones hay|que opciones puedo decir|qué opciones puedo decir|cual es el folio|cuál es el folio|de donde saco el folio|de dónde saco el folio|perdi el folio|perdí el folio|no entiendo|ayuda)\b/iu;
const consentimientoAporte = /^(?:(?:si|sí)[, ]+)?(?:enviar|compartir|mandar|registrar)(?: mi)? (?:aporte|aportacion|aportación)(?: por favor)?[.! ]*$/iu;
const consentimientoRetiro = /^(?:(?:si|sí)[, ]+)?(?:retirar|borrar|eliminar)(?: mi)? (?:aporte|aportacion|aportación)(?: por favor)?[.! ]*$/iu;
const afirmacionExplicita = /^(?:de acuerdo|adelante|confirmo|sí,? confirmo|si,? confirmo|sí,? acepto|si,? acepto|sí,? enviar|si,? enviar|sí,? retirar|si,? retirar)[.! ]*$/iu;
const reintentar = /^(?:reintentar|reintentar el envío|reintentar el retiro|intentar de nuevo|volver a intentar)[.! ]*$/iu;
const cancelar = /^(?:cancelar|mejor luego|olvídalo|olvidalo|no continuar|detener|salir)[.! ]*$/iu;

function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-MX').replace(/[^a-z0-9]+/g, ' ').trim();
}

function valorCanonico(campo, alias) {
  const objetivo = normalizar(alias);
  for (const valor of opciones[campo]) {
    if (normalizar(valor) === objetivo || (sinonimos[campo]?.[valor] || []).some(item => normalizar(item) === objetivo)) return valor;
  }
  return null;
}

function listadoCatalogo(campo) {
  return opciones[campo].flatMap(valor => [valor, ...(sinonimos[campo]?.[valor] || [])])
    .map(alias => ({ valor: valorCanonico(campo, alias), alias: normalizar(alias) }))
    .filter(item => item.valor && item.alias.length >= 3);
}

function coincidencias(campo, textoNormalizado) {
  const texto = ' ' + textoNormalizado + ' ';
  const encontradas = [];
  for (const item of listadoCatalogo(campo)) {
    const frase = ' ' + item.alias + ' ';
    let desde = 0;
    let inicio;
    while ((inicio = texto.indexOf(frase, desde)) !== -1) {
      encontradas.push({ valor: item.valor, inicio: inicio + 1, fin: inicio + 1 + item.alias.length });
      desde = inicio + frase.length - 1;
    }
  }
  const especificas = encontradas.filter(item => !encontradas.some(otra =>
    otra.inicio <= item.inicio && otra.fin >= item.fin &&
    (otra.inicio < item.inicio || otra.fin > item.fin)
  ));
  const valores = [...new Set(especificas.map(item => item.valor))];
  if (!valores.length) return null;
  return valores.length === 1 ? { valor: valores[0] } : { ambiguos: valores };
}

function extraer(texto) {
  const textoNormalizado = normalizar(texto);
  const campos = {};
  const ambiguos = {};
  for (const campo of Object.keys(opciones)) {
    const match = coincidencias(campo, textoNormalizado);
    if (match?.valor) campos[campo] = match.valor;
    if (match?.ambiguos) ambiguos[campo] = match.ambiguos;
  }
  return { campos, ambiguos };
}

function esConfirmacion(texto, tipo) {
  const limpio = normalizar(texto);
  if (tipo === 'share') {
    return consentimientoAporte.test(limpio) || afirmacionExplicita.test(limpio) && /(?:enviar|confirmo|acepto|adelante|de acuerdo)/u.test(limpio);
  }
  return consentimientoRetiro.test(limpio) || afirmacionExplicita.test(limpio) && /(?:retirar|confirmo|acepto|adelante|de acuerdo)/u.test(limpio);
}

function mensaje(texto, opcionesRespuesta) {
  return opcionesRespuesta?.length ? { texto, opciones: opcionesRespuesta } : { texto };
}

function resumen(campos) {
  return [
    'Entidad o ámbito: ' + campos.estado,
    'Materia: ' + campos.materia,
    'Traba: ' + campos.barrera,
    'Opción a investigar: ' + campos.alternativa
  ].join('\n');
}

function preguntaPor(campo) {
  const etiquetas = {
    estado: '¿En qué entidad o ámbito ocurre?',
    materia: '¿De qué materia se trata?',
    barrera: '¿Cuál es la traba que observaste?',
    alternativa: '¿Qué opción propones que investiguemos?'
  };
  return mensaje(etiquetas[campo] + ' Puedes contestar con una frase como estas:', ejemplos[campo]);
}

export function crearAportes(dependencias = {}) {
  const enviar = dependencias.fetchImpl || ((url, init) => fetch(url, init));
  const nuevoFolio = dependencias.crearFolio || (() => globalThis.crypto.randomUUID());
  const estado = {
    flujo: null,
    campos: {},
    folio: null,
    payload: null,
    controlador: null,
    epoch: 0
  };

  function reiniciar() {
    estado.epoch += 1;
    estado.controlador?.abort();
    estado.controlador = null;
    estado.flujo = null;
    estado.campos = {};
    estado.folio = null;
    estado.payload = null;
  }

  function cancelarFlujo() {
    reiniciar();
    return mensaje('De acuerdo, no se envió ni retiró nada. Si quieres, puedes empezar de nuevo cuando gustes.');
  }

  function avisoPrivacidad() {
    return mensaje('Para una aportación solo se envían las cuatro categorías acordadas y un folio aleatorio, después de que confirmes. No se envía el texto libre de la conversación. La página de aportaciones muestra el aviso completo y el enlace de privacidad de Cloudflare.');
  }

  function aplicarCampos(extraidos) {
    let cambio = false;
    for (const [campo, valor] of Object.entries(extraidos.campos)) {
      if (estado.campos[campo] !== valor) {
        estado.campos[campo] = valor;
        cambio = true;
      }
    }
    return cambio;
  }

  function primerPendiente() {
    return Object.keys(opciones).find(campo => !estado.campos[campo]);
  }

  function confirmarAporte() {
    return mensaje(
      'Revisa este resumen:\n' + resumen(estado.campos) +
      '\n\n¿Confirmas que envíe solo estas categorías y un folio aleatorio para revisión? Escribe “Sí, enviar mi aporte” para confirmar. No enviaré el texto de la conversación.',
      ['Sí, enviar mi aporte', 'Cancelar']
    );
  }

  async function enviarAporte() {
    if (estado.controlador) return mensaje('Estoy intentando enviar tu aporte. Espera un momento.');
    if (!estado.folio) estado.folio = nuevoFolio();
    if (!estado.payload) estado.payload = {
      ...estado.campos,
      folio: estado.folio
    };
    const controller = new AbortController();
    const epoch = estado.epoch;
    estado.controlador = controller;
    try {
      const respuesta = await enviar('/api/aportes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(estado.payload),
        signal: controller.signal
      });
      if (epoch !== estado.epoch) return null;
      if (!respuesta?.ok) throw new Error('falló el envío');
      estado.controlador = null;
      const folio = estado.folio;
      estado.flujo = null;
      estado.campos = {};
      estado.payload = null;
      estado.folio = null;
      return mensaje('Tu aportación quedó pendiente de revisión. Guarda este folio si después quieres retirarla: ' + folio);
    } catch {
      if (epoch !== estado.epoch) return null;
      estado.controlador = null;
      estado.flujo = 'share-retry';
      return mensaje('No pude confirmar el envío. No iniciaré otro folio: puedes escribir “Reintentar” para repetir la misma solicitud con el mismo folio, o “Cancelar” para salir.');
    }
  }

  async function enviarRetiro() {
    if (estado.controlador) return mensaje('Estoy intentando retirar la aportación. Espera un momento.');
    const controller = new AbortController();
    const epoch = estado.epoch;
    estado.controlador = controller;
    try {
      const respuesta = await enviar('/api/retirar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folio: estado.folio }),
        signal: controller.signal
      });
      if (epoch !== estado.epoch) return null;
      if (!respuesta?.ok) throw new Error('falló el retiro');
      if (respuesta.status === 202) {
        estado.controlador = null;
        estado.flujo = 'withdraw-retry';
        return mensaje('Registré tu solicitud de retiro. La eliminación sigue pendiente. Conserva tu folio como comprobante. Puedes decir “Reintentar” para consultar de nuevo o “Cancelar” para salir.');
      }
      estado.controlador = null;
      estado.flujo = null;
      estado.folio = null;
      return mensaje('Listo. Si existía una aportación con ese folio, quedó retirada.');
    } catch {
      if (epoch !== estado.epoch) return null;
      estado.controlador = null;
      estado.flujo = 'withdraw-retry';
      return mensaje('No pude confirmar el retiro. Puedes escribir “Reintentar” para repetirlo con el mismo folio, o “Cancelar” para salir.');
    }
  }

  async function responder(texto, historial = []) {
    void historial;
    const original = String(texto ?? '').trim();
    if (!original) return null;
    const normalizado = normalizar(original);

    if (/\b(?:aviso de privacidad|privacidad|que datos envias|qué datos envías|que se guarda|qué se guarda)\b/iu.test(normalizado)) {
      return avisoPrivacidad();
    }

    if (urgencia.test(normalizado) || preguntaLegal.test(normalizado)) return null;

    if (cancelar.test(normalizado)) {
      if (estado.flujo) return cancelarFlujo();
      return null;
    }

    if (estado.flujo === 'share-retry') {
      if (reintentar.test(normalizado) || esConfirmacion(original, 'share')) return enviarAporte();
      if (/[?¿]/u.test(original) && !preguntaAyuda.test(normalizado)) return null;
      return mensaje('La solicitud anterior conserva el mismo folio. Escribe “Reintentar” para repetirla o “Cancelar” para salir.');
    }

    if (estado.flujo === 'withdraw-retry') {
      if (reintentar.test(normalizado) || esConfirmacion(original, 'withdraw')) return enviarRetiro();
      if (/[?¿]/u.test(original) && !preguntaAyuda.test(normalizado)) return null;
      return mensaje('El retiro anterior conserva el mismo folio. Escribe “Reintentar” para repetirlo o “Cancelar” para salir.');
    }

    if (estado.flujo === 'share-confirm') {
      const extraidos = extraer(original);
      const cambio = aplicarCampos(extraidos);
      const ambiguo = Object.entries(extraidos.ambiguos)[0];
      if (ambiguo) {
        const [campo, valores] = ambiguo;
        return mensaje('Mencionaste más de una opción para ' + nombres[campo] + '. ¿Cuál quieres incluir?', valores.map(valor => 'Es ' + valor));
      }
      if (cambio) return confirmarAporte();
      if (esConfirmacion(original, 'share')) return enviarAporte();
      if (preguntaAyuda.test(normalizado)) return mensaje('La aportación resume categorías generales. No escribas nombres ni detalles de un caso. Si el resumen es correcto, confirma con “Sí, enviar mi aporte”.');
      if (/[?¿]/u.test(original)) return null;
      return mensaje('Si el resumen está correcto, escribe “Sí, enviar mi aporte”. Para salir, escribe “Cancelar”.');
    }

    if (estado.flujo === 'withdraw-confirm') {
      if (esConfirmacion(original, 'withdraw')) return enviarRetiro();
      if (preguntaAyuda.test(normalizado)) return mensaje('El folio se usa para localizar la aportación. No lo mostraré en la conversación. Confirma con “Sí, retirar mi aporte” si quieres continuar.');
      if (/[?¿]/u.test(original)) return null;
      return mensaje('Para retirar la aportación, confirma con “Sí, retirar mi aporte”. También puedes escribir “Cancelar”.');
    }

    const pedirRetiro = /^(?:por favor[, ]+)?(?:(?:quiero|necesito|puedes|podrias)\s+)?(?:retira(?:r)?|borra(?:r)?|elimina(?:r)?)\s+(?:(?:mi|la|el|un|una)\s+)?(?:aportacion|aporte|mana)\b/.test(normalizado);
    if (pedirRetiro) {
      estado.flujo = 'withdraw-code';
      if (!original.match(/[0-9a-f]{8}-[0-9a-f-]{27}/i)) {
        return mensaje('Comparte el folio UUID de confirmación. Te pediré confirmación antes de retirarla.');
      }
    }
    if (estado.flujo === 'withdraw-code') {
      const folio = original.match(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/iu)?.[0];
      if (!folio || !uuidV4.test(folio)) {
        if (preguntaAyuda.test(normalizado)) return mensaje('El folio es el UUID que apareció al terminar el envío de una aportación. Si no lo conservas, no puedo localizarla desde el chat.');
        if (/[?¿]/u.test(original)) return null;
        return mensaje('Comparte el folio UUID de confirmación. No incluyas otros datos personales.');
      }
      estado.folio = folio.toLowerCase();
      estado.flujo = 'withdraw-confirm';
      return mensaje('Encontré el folio. ¿Confirmas que retire la aportación asociada? Escribe “Sí, retirar mi aporte”.', ['Sí, retirar mi aporte', 'Cancelar']);
    }

    const iniciarAporte = /\bquiero (?:compartir|aportar|proponer) (?:una )?ma[nñ]a\b/iu.test(original) ||
      /\bquiero compartir una experiencia para investigarla\b/iu.test(original);
    if (iniciarAporte) {
      estado.flujo = 'share-details';
      estado.campos = {};
      estado.folio = null;
      estado.payload = null;
      const extraidos = extraer(original);
      aplicarCampos(extraidos);
      const ambiguo = Object.entries(extraidos.ambiguos)[0];
      if (ambiguo) {
        const [campo, valores] = ambiguo;
        return mensaje('Para empezar, dime cuál opción corresponde a ' + nombres[campo] + '.', valores.map(valor => 'Es ' + valor));
      }
      const pendiente = primerPendiente();
      if (pendiente) return preguntaPor(pendiente);
      estado.flujo = 'share-confirm';
      return confirmarAporte();
    }

    if (estado.flujo === 'share-details') {
      if (preguntaAyuda.test(normalizado)) {
        const pendiente = primerPendiente();
        return mensaje('Puedes contar solo las categorías generales; no escribas nombres, direcciones, teléfonos ni detalles que identifiquen un caso. ' +
          (pendiente ? 'Para continuar, dime ' + nombres[pendiente] + '.' : 'Después revisaremos el resumen antes de enviar.'));
      }
      const extraidos = extraer(original);
      if (Object.keys(extraidos.campos).length === 0 && Object.keys(extraidos.ambiguos).length === 0 && /[?¿]/u.test(original)) return null;
      aplicarCampos(extraidos);
      const ambiguo = Object.entries(extraidos.ambiguos)[0];
      if (ambiguo) {
        const [campo, valores] = ambiguo;
        return mensaje('Mencionaste más de una opción para ' + nombres[campo] + '. ¿Cuál quieres decir?', valores.map(valor => 'Es ' + valor));
      }
      const pendiente = primerPendiente();
      if (pendiente) return preguntaPor(pendiente);
      estado.flujo = 'share-confirm';
      return confirmarAporte();
    }

    if (preguntaAyuda.test(normalizado)) return avisoPrivacidad();
    return null;
  }

  return { responder, reiniciar };
}
