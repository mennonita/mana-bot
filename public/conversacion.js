const normalizar = texto => texto.toLocaleLowerCase('es-MX').normalize('NFD').replace(/\p{M}/gu, '');

const PATRONES_EMERGENCIA = [
  /\ben (?:peligro|riesgo) (?:ahora(?: mismo)?|ahorita|en este momento)\b/,
  /\b(?:me esta(?:n)? (?:golpeando|pegando|atacando)|(?:esta|estan) (?:golpeando|atacando|abusando de) (?:a )?(?:mi |un[ao]? |el |la )?(?:hij[oa]|nin[oa]|menor)|(?:me |nos |lo |la )?(?:va|van) a matar(?:me|nos|lo|la)?|peligro inmediato|(?:me |nos )?amenaza(?:n)? (?:con (?:un |una )?(?:arma|cuchillo|pistola)|de muerte (?:ahora|ahorita)))\b/,
  /\b(?:llama(?:r)?|marca(?:r)?) al 911\b|\b911\b/
];

const OTRO_TRAMITE = /\b(?:otro (?:tramite|expediente|escrito|asunto|caso)|nuev[oa] (?:tramite|escrito|expediente|caso|solicitud)|(?:es|sera) para otra persona)\b/;

const CAMBIOS_EXPLICITOS = /\b(?:cambiando de tema|cambio de tema|otra pregunta|otra consulta|pasando a otro tema|dejando eso|ahora otra cosa)\b/;

function detectarIntencion(texto) {
  const t = normalizar(texto);
  const quiereAccion = /\b(?:quiero|quisiera|necesito|ocupo|me gustaria|me gustaría|deseo|ayudame|me ayudas|podrias|puedes)\b/;
  const verboEscrito = /\b(?:preparar|redactar|escribir|hacer|armar|crear|generar)\b/;
  const objetoEscrito = /\b(?:escrito|solicitud|oficio|carta|borrador)\b/;
  if ((quiereAccion.test(t) && verboEscrito.test(t) && objetoEscrito.test(t)) ||
      (quiereAccion.test(t) && /\b(?:un |el |mi )?(?:escrito|solicitud de seguimiento|oficio|carta)\b/.test(t)) ||
      (verboEscrito.test(t) && /\b(?:escrito|solicitud de seguimiento|oficio|carta)\b/.test(t))) return 'escrito';

  const accionAporte = /\b(?:compartir|aportar|contribuir|enviar)\b/;
  const retiroAporte = /\b(?:retirar|quitar|borrar|eliminar)\b/;
  const objetosAporte = /\b(?:ma(?:n|ñ)a|aporte|aportacion|contribucion)\b/;
  if ((quiereAccion.test(t) && (accionAporte.test(t) || retiroAporte.test(t)) && objetosAporte.test(t)) ||
      (accionAporte.test(t) && /\b(?:una? )?ma(?:n|ñ)a\b/.test(t)) ||
      (retiroAporte.test(t) && /\b(?:mi |un |una )?(?:aporte|aportacion|contribucion)\b/.test(t))) return 'aportar';
  return null;
}

function esEmergencia(texto) {
  const t = normalizar(texto);
  const sinNegaciones = t.replace(/\bno (?:estoy|estamos|esta|estan|estas|se encuentra|se encuentran) en (?:peligro|riesgo)\b/g, '');
  return PATRONES_EMERGENCIA.some(pattern => pattern.test(sinNegaciones));
}

function esCambioDeTema(texto) {
  return CAMBIOS_EXPLICITOS.test(normalizar(texto));
}

function historialValido(historial) {
  if (!Array.isArray(historial)) return [];
  return historial.slice(-2).filter(turno =>
    typeof turno?.pregunta === 'string' && typeof turno?.respuesta === 'string'
  ).map(turno => ({
    pregunta: turno.pregunta.slice(0, 650),
    respuesta: turno.respuesta.slice(0, 1600)
  }));
}

export function crearConversacion(dependencias = {}) {
  let escritorPromise = null;
  let aportesPromise = null;
  let flujoActivo = null;
  let generacion = 0;
  // Solo texto de la persona, en memoria de esta pestaña, para el siguiente escrito.
  let contextoTramite = [];
  const historiales = { escrito: [], aportar: [] };

  function cargarEscritor() {
    if (!escritorPromise) {
      escritorPromise = (typeof dependencias.crearEscritor === 'function'
        ? Promise.resolve().then(() => dependencias.crearEscritor())
        : import('./escrito/conversacion.js').then(modulo => {
          if (typeof modulo.crearEscritor !== 'function') throw new TypeError('No está disponible crearEscritor.');
          return modulo.crearEscritor({ obtenerNombre: dependencias.obtenerNombre });
        })).then(flow => {
          if (!flow || typeof flow.responder !== 'function') throw new TypeError('El flujo de escritos no es válido.');
          return flow;
        });
    }
    return escritorPromise;
  }

  function cargarAportes() {
    if (!aportesPromise) {
      aportesPromise = (typeof dependencias.crearAportes === 'function'
        ? Promise.resolve().then(() => dependencias.crearAportes())
        : import('./aportar/conversacion.js').then(async modulo => {
          if (typeof modulo.crearAportes !== 'function') throw new TypeError('No está disponible crearAportes.');
          return await modulo.crearAportes();
        })).then(flow => {
          if (!flow || typeof flow.responder !== 'function') throw new TypeError('El flujo de aportes no es válido.');
          return flow;
        });
    }
    return aportesPromise;
  }

  const obtenerInstancia = flujo => flujo === 'escrito' ? cargarEscritor() : cargarAportes();

  function reiniciar() {
    generacion += 1;
    contextoTramite = [];
    flujoActivo = null;
    historiales.escrito = [];
    historiales.aportar = [];
    for (const promesa of [escritorPromise, aportesPromise]) {
      if (promesa) promesa.then(flow => flow?.reiniciar?.()).catch(() => {});
    }
  }

  function desactivar() {
    contextoTramite = [];
    const anterior = flujoActivo;
    flujoActivo = null;
    if (anterior) {
      historiales[anterior] = [];
      const promesa = anterior === 'escrito' ? escritorPromise : aportesPromise;
      if (promesa) promesa.then(flow => flow?.reiniciar?.()).catch(() => {});
    }
  }

  async function intentarFlujo(flujo, pregunta, antecedentes, inicio) {
    try {
      const instancia = await obtenerInstancia(flujo);
      if (inicio !== generacion) return null;
      const contextoLocal = historiales[flujo].slice(-6);
      const contextoLegal = flujo === 'escrito' && contextoLocal.length === 0 ? antecedentes : [];
      const respuesta = await instancia.responder(pregunta, [...contextoLegal, ...contextoLocal]);
      if (inicio !== generacion) return null;
      if (respuesta === null || respuesta === undefined) return null;
      if (!respuesta || typeof respuesta !== 'object' || typeof respuesta.texto !== 'string' || !respuesta.texto.trim()) {
        throw new TypeError('La respuesta del flujo no es válida.');
      }
      const salida = {
        ...respuesta,
        flujo,
        opciones: Array.isArray(respuesta.opciones) ? [...respuesta.opciones] : []
      };
      if (!salida.opciones.includes('Cambiar a orientación jurídica')) {
        salida.opciones.push('Cambiar a orientación jurídica');
      }
      historiales[flujo].push({ pregunta, respuesta: respuesta.texto });
      flujoActivo = flujo;
      return salida;
    } catch {
      if (inicio !== generacion) return null;
      throw new Error('local-flow-failed');
    }
  }

  async function encaminar(pregunta, antecedentes) {
    const inicio = generacion;
    const explicito = detectarIntencion(pregunta);
    const flujoAnterior = flujoActivo;
    const flujo = explicito || flujoAnterior;

    if (flujo) {
      if (explicito && explicito !== flujoAnterior) {
        flujoActivo = null;
        historiales[explicito] = [];
        if (explicito === 'escrito') escritorPromise = null;
        else aportesPromise = null;
      }
      try {
        const respuesta = await intentarFlujo(flujo, pregunta, antecedentes, inicio);
        if (respuesta) return respuesta;
        if (inicio !== generacion) return null;
        if (flujoActivo === flujo) flujoActivo = null;
        return null;
      } catch {
        if (inicio !== generacion) return null;
        flujoActivo = null;
        return {
          flujo,
          texto: 'No pude continuar este flujo en este momento. Puedes intentarlo otra vez o cambiar a orientación jurídica.',
          opciones: ['Cambiar a orientación jurídica']
        };
      }
    }

    // Sin un flujo activo ni una intención clara, cada módulo aplica sus propias
    // reglas de alcance antes de que el mensaje llegue a orientación jurídica.
    try {
      const respuestaEscritor = await intentarFlujo('escrito', pregunta, antecedentes, inicio);
      if (respuestaEscritor) return respuestaEscritor;
    } catch {
      // Un fallo del escritor sin intención explícita no bloquea otros temas.
    }
    if (inicio !== generacion) return null;
    try {
      const respuestaAportes = await intentarFlujo('aportar', pregunta, [], inicio);
      if (respuestaAportes) return respuestaAportes;
    } catch {
      // Un fallo de aportes sin intención explícita no bloquea otros temas.
    }
    return null;
  }

  async function responder(texto, historialLegal = []) {
    if (typeof texto !== 'string' || !texto.trim()) return null;
    const pregunta = texto.trim();
    if (esEmergencia(pregunta)) {
      desactivar();
      return null;
    }
    const cambioTema = esCambioDeTema(pregunta);
    const otroAsunto = cambioTema || OTRO_TRAMITE.test(normalizar(pregunta));
    if (otroAsunto) desactivar();
    const turno = { pregunta: pregunta.slice(0, 650), respuesta: '' };
    if (cambioTema && !detectarIntencion(pregunta)) {
      contextoTramite = [turno];
      return null;
    }
    const anterior = flujoActivo;
    const inicio = generacion;
    const contexto = contextoTramite.length ? contextoTramite : historialValido(otroAsunto ? [] : historialLegal);
    const respuesta = await encaminar(pregunta, contexto);
    if (inicio !== generacion) return null;
    if (respuesta || anterior) {
      contextoTramite = [];
    } else {
      // La consulta puede aportar datos aunque la respuesta jurídica tarde o falle.
      contextoTramite = [...contexto, turno].slice(-12);
    }
    if (!respuesta) {
      // La próxima solicitud parte de los mensajes del asunto actual.
      historiales.escrito = [];
      escritorPromise = null;
    }
    return respuesta;
  }

  async function retomarTramite(tramite) {
    desactivar();
    const inicio = generacion;
    const instancia = await cargarEscritor();
    if (inicio !== generacion) return null;
    const respuesta = instancia.retomar(tramite);
    if (!respuesta) return null;
    flujoActivo = 'escrito';
    historiales.escrito = [];
    return { ...respuesta, flujo: 'escrito', opciones: ['Cambiar a orientación jurídica'] };
  }

  return { responder, reiniciar, desactivar, retomarTramite };
}
