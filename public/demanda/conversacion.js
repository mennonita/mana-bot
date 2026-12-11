const CAMPOS = [
  'nombre', 'despido', 'hechos', 'patron', 'domicilioPatron', 'actividad',
  'puesto', 'ingreso', 'salario', 'prestaciones', 'pruebas', 'conciliacion',
  'juicioPrevio', 'representacion', 'anexos', 'domicilioActor', 'tribunal'
];
const LIMITES = { hechos: 1400, pruebas: 1400 };
const MAX_CAMPO = 450;
const ETIQUETAS = {
  tribunal: 'Tribunal',
  nombre: 'Nombre ficticio de la persona trabajadora',
  domicilioActor: 'Domicilio ficticio para notificaciones de la parte actora',
  patron: 'Nombre o razón social ficticia del patrón',
  domicilioPatron: 'Domicilio ficticio del patrón o lugar de trabajo',
  actividad: 'Actividad del patrón',
  puesto: 'Puesto',
  ingreso: 'Fecha de ingreso',
  salario: 'Salario',
  despido: 'Circunstancias del despido',
  hechos: 'Hechos',
  prestaciones: 'Prestaciones reclamadas',
  pruebas: 'Pruebas y hechos que buscan demostrar',
  conciliacion: 'Conciliación prejudicial',
  juicioPrevio: 'Juicio anterior contra el mismo patrón',
  representacion: 'Comparecencia o representación',
  anexos: 'Anexos disponibles'
};
const PREGUNTAS = {
  tribunal: 'Si ya sabes el nombre exacto del Tribunal Laboral ante el que se presentaría, escríbelo. No voy a inferir ciudad ni competencia. Si no lo sabes, puedes omitirlo.',
  nombre: 'Escribe un nombre completamente ficticio para la persona trabajadora. No uses tu nombre ni el de otra persona real.',
  domicilioActor: 'Escribe un domicilio totalmente ficticio para notificaciones de la parte actora. No incluyas un domicilio real.',
  patron: 'Escribe el nombre o razón social ficticia del patrón. Si no lo conoces, puedes omitirlo; después registraré el lugar de trabajo y la actividad que indiques.',
  domicilioPatron: 'Escribe un domicilio completamente ficticio del patrón o del lugar donde se prestó el trabajo. Si no lo sabes, omítelo.',
  actividad: '¿A qué actividad se dedica el patrón? Usa una descripción ficticia. Este dato importa si no se conoce el nombre del patrón; no lo voy a inferir.',
  puesto: '¿Qué puesto ficticio ocupaba la persona trabajadora? Puedes omitirlo.',
  ingreso: 'Indica una fecha de ingreso completamente ficticia o escribe “omitir”. No agregaré fechas por mi cuenta.',
  salario: 'Escribe el salario ficticio y cómo se pagaba, si lo sabes. No calcularé prestaciones ni montos. También puedes omitirlo.',
  despido: 'Describe con datos ficticios cuándo y cómo ocurrió el despido, quién lo comunicó y qué se dijo, si lo sabes.',
  hechos: 'Cuenta los hechos relevantes en orden y con datos ficticios. No agregues IDs, teléfonos, correos, nombres de testigos ni información sensible. Máximo 1,400 caracteres; puedes omitir.',
  prestaciones: '¿Qué prestaciones o reparación quiere reclamar la persona? Escribe solo lo que solicita, sin montos inventados. Si no lo sabes, omítelo para revisión jurídica.',
  pruebas: 'Describe cada prueba ficticia, qué hecho concreto intenta demostrar y si está disponible. Si no la tienes, indica dónde podría localizarse y qué gestión pedirías. No incluyas contactos ni copias. Máximo 1,400 caracteres; puedes omitir.',
  conciliacion: '¿Qué ocurrió con la conciliación prejudicial? Indica solo datos ficticios: si acudiste, si hubo acuerdo y qué constancia recibiste. Si no has acudido o no lo sabes, dilo. No asumiré una excepción.',
  juicioPrevio: '¿Hubo un juicio anterior de esta persona contra el mismo patrón? Indica sí, no o no lo sabes; si sí, añade solo datos ficticios que conozcas.',
  representacion: '¿La persona comparecería por su propio derecho o mediante apoderado? Si hay representante, describe de forma ficticia qué autorización y acreditación existen. La revisión jurídica verificará los requisitos.',
  anexos: '¿Qué anexos ficticios están disponibles? Puedes mencionar constancia de conciliación, documento de representación y pruebas, sin adjuntar copias ni incluir IDs. Si no hay datos, omite.'
};
const COMANDO_CONTINUAR = 'Continuar mi borrador de demanda';
const COMANDO_INICIAR = 'Preparar demanda laboral';
const COMANDO_GUARDAR = 'Guardar mi demanda';
const COMANDO_RETOMAR = 'Retomar mi demanda';
const COMANDO_BORRAR = 'Borrar mi demanda';
const NORMALIZAR = texto => String(texto ?? '')
  .normalize('NFD')
  .replace(/\p{M}/gu, '')
  .toLocaleLowerCase('es-MX')
  .trim()
  .replace(/[.!?¡¿]+$/u, '')
  .replace(/\s+/gu, ' ');
const BARE_INTENT = /^(?:preparar demanda laboral|quiero preparar demanda laboral|preparar una demanda laboral|quiero preparar una demanda laboral)$/u;
const REAL_RE = /\b(?:caso real|datos reales|mis datos reales|quiero usar (?:mis )?datos reales|voy a poner mis datos|es (?:mi )?caso verdadero)\b/u;
const LLAVE_RE = /MANA1-/iu;
const IDENTIFICADOR_RE = /\b(?:[A-Z]{4}\d{6}[HM][A-Z0-9]{7}|[A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3}|\d{11,18})\b/iu;
const CONTACTO_RE = /\b(?:curp|rfc|nss|telefono|teléfono|correo|email|identificacion|identificación|numero de seguro social|copia de identificacion)\b/iu;
const URGENCIA_RE = /\b(?:peligro inmediato|en (?:peligro|riesgo) (?:ahora|ahorita|en este momento)|me (?:estan|esta) (?:golpeando|pegando|atacando)|(?:me|nos|lo|la) van? a matar|llama(?:r)? al 911|marca(?:r)? al 911)\b/u;
const CAMBIO_TEMA_RE = /\b(?:cambiando de tema|cambio de tema|otra pregunta|otra consulta|pasando a otro tema|dejando eso|ahora otra cosa)\b/u;
const SCOPE_OUT_RE = /\b(?:empleo publico|servidor publico|discriminacion|acoso|hostigamiento|seguridad social|riesgo de trabajo|sindicato|colectivo|trabajo forzoso|trata laboral|trabajo infantil|menor de edad|muerte del trabajador|beneficiario)\b/u;
const OMITIR_RE = /^(?:omitir|omito|prefiero omitir|sin dato|paso|no lo se|no recuerdo|no aplica)$/u;
const ACEPTAR_GATE_RE = /^(?:si, solo usare datos ficticios|solo usare datos ficticios|confirmo que usare datos ficticios|continuar con datos ficticios)$/u;
const ACEPTAR_SCOPE_RE = /^(?:si, es empleo privado y despido individual ordinario|si, es privado y despido individual ordinario|confirmo el alcance)$/u;
const EDIT_ALIASES = {
  tribunal: ['tribunal', 'juzgado'],
  nombre: ['nombre', 'persona trabajadora', 'actor', 'actora'],
  domicilioActor: ['domicilio actor', 'domicilio de la parte actora', 'domicilio para notificaciones'],
  patron: ['patron', 'empresa', 'razon social', 'empleador'],
  domicilioPatron: ['domicilio patron', 'domicilio del patron', 'lugar de trabajo'],
  actividad: ['actividad', 'giro'],
  puesto: ['puesto', 'cargo'],
  ingreso: ['ingreso', 'fecha de ingreso'],
  salario: ['salario', 'sueldo'],
  despido: ['despido', 'circunstancias del despido'],
  hechos: ['hechos'],
  prestaciones: ['prestaciones', 'lo que reclama'],
  pruebas: ['pruebas', 'evidencia'],
  conciliacion: ['conciliacion'],
  juicioPrevio: ['juicio previo', 'juicio anterior'],
  representacion: ['representacion', 'apoderado'],
  anexos: ['anexos']
};

function vacio() {
  return Object.fromEntries(CAMPOS.map(campo => [campo, '']));
}

function respuesta(texto, opciones = [], extras = {}) {
  return {
    flujo: 'demanda',
    texto,
    opciones,
    ocultarPregunta: true,
    ...extras
  };
}

function campoSeguro(campo, texto) {
  const valor = String(texto ?? '').trim();
  const limite = LIMITES[campo] || MAX_CAMPO;
  if ([...valor].length > limite || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\p{Cs}]/u.test(valor)) return null;
  return valor;
}

function clonarCampos(valor) {
  const limpio = vacio();
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return limpio;
  for (const campo of CAMPOS) {
    if (typeof valor[campo] !== 'string') continue;
    const validado = campoSeguro(campo, valor[campo]);
    if (validado !== null) limpio[campo] = validado;
  }
  return limpio;
}

function descripcionPendientes(campos) {
  const pendientes = [];
  if (!campos.tribunal) pendientes.push('Identificar el Tribunal competente sin inferirlo por ubicación.');
  if (!campos.nombre) pendientes.push('Nombre ficticio de la persona trabajadora.');
  if (!campos.domicilioActor) pendientes.push('Domicilio ficticio de la parte actora para notificaciones.');
  if (!campos.patron && !(campos.domicilioPatron && campos.actividad)) {
    pendientes.push('Nombre del patrón o, si se ignora, domicilio ficticio del lugar de trabajo y actividad del patrón (LFT, art. 712).');
  } else if (!campos.domicilioPatron) {
    pendientes.push('Domicilio ficticio del patrón o del lugar de trabajo.');
  }
  if (!campos.prestaciones) pendientes.push('Precisar las prestaciones reclamadas.');
  if (!campos.hechos) pendientes.push('Describir los hechos que sustentan la petición.');
  if (!campos.pruebas) pendientes.push('Relacionar las pruebas con los hechos que buscan demostrar.');
  if (!campos.conciliacion) {
    pendientes.push('Precisar la situación de la conciliación prejudicial y revisar si existe alguna excepción aplicable.');
  } else if (/\b(?:no he acudido|no he iniciado|sin iniciar|no se ha solicitado|no lo se|no estoy seguro)\b/u.test(NORMALIZAR(campos.conciliacion))) {
    pendientes.push('Revisar el requisito de conciliación prejudicial y cualquier excepción antes de presentar.');
  } else if (/\b(?:sin acuerdo|no hubo acuerdo|constancia|concluida)\b/u.test(NORMALIZAR(campos.conciliacion)) && !campos.anexos) {
    pendientes.push('Verificar y anexar la constancia de conciliación que corresponda, si aplica.');
  }
  if (!campos.juicioPrevio) pendientes.push('Confirmar si hubo juicio anterior contra el mismo patrón (LFT, art. 872).');
  if (!campos.representacion) pendientes.push('Confirmar si comparece directamente o mediante apoderado.');
  if (/\b(?:apoderad|representante|abogad)\b/u.test(NORMALIZAR(campos.representacion)) && !campos.anexos) {
    pendientes.push('Verificar documentos de personalidad y representación (LFT, arts. 692 y 872).');
  }
  if (!campos.anexos) pendientes.push('Revisar anexos: constancia de conciliación, representación si aplica y pruebas disponibles.');
  if (!campos.despido) pendientes.push('Completar las circunstancias del despido.');
  return pendientes;
}

function armarBloques(campos) {
  const pendientes = descripcionPendientes(campos);
  const valorOmitido = key => campos[key] || 'Pendiente de completar';
  const bloque = (tipo, texto) => ({ tipo, texto });
  const bloques = [
    bloque('titulo', 'Borrador de demanda laboral individual por despido'),
    bloque('aviso', 'DEMO: usa solo datos ficticios. Borrador para revisión de una persona profesional del derecho. No se ha presentado ante autoridad.'),
    bloque('normal', 'Tribunal: ' + valorOmitido('tribunal')),
    bloque('normal', 'Parte actora, nombre ficticio: ' + valorOmitido('nombre')),
    bloque('normal', 'Domicilio ficticio para notificaciones de la parte actora: ' + valorOmitido('domicilioActor')),
    bloque('normal', 'Patrón: ' + valorOmitido('patron')),
    bloque('normal', 'Domicilio ficticio del patrón o lugar de trabajo: ' + valorOmitido('domicilioPatron')),
    bloque('normal', 'Actividad del patrón: ' + valorOmitido('actividad')),
    bloque('normal', 'Puesto: ' + valorOmitido('puesto') + '\nFecha de ingreso: ' + valorOmitido('ingreso') + '\nSalario indicado: ' + valorOmitido('salario')),
    bloque('normal', 'Circunstancias del despido:\n' + valorOmitido('despido')),
    bloque('normal', 'Hechos:\n' + valorOmitido('hechos')),
    bloque('normal', 'Prestaciones reclamadas según lo indicado:\n' + valorOmitido('prestaciones')),
    bloque('normal', 'Pruebas y hechos que se busca demostrar:\n' + valorOmitido('pruebas')),
    bloque('normal', 'Conciliación prejudicial:\n' + valorOmitido('conciliacion')),
    bloque('normal', 'Juicio anterior contra el mismo patrón:\n' + valorOmitido('juicioPrevio')),
    bloque('normal', 'Comparecencia o representación:\n' + valorOmitido('representacion')),
    bloque('normal', 'Anexos mencionados:\n' + valorOmitido('anexos')),
    bloque('normal', 'Pendientes para revisión:\n' + (pendientes.length ? '• ' + pendientes.join('\n• ') : 'Revisar competencia, procedencia, pruebas, anexos y cualquier prestación aplicable.')),
    bloque('normal', 'Firma de la parte actora: ______________________________'),
    bloque('aviso', 'Referencia: Ley Federal del Trabajo, última reforma DOF 14-05-2026, arts. 684-B, 685 Ter, 692, 712 y 872. Texto oficial: https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf')
  ];
  return bloques.slice(0, 30);
}

function limpiarDemandaGuardada(valor) {
  if (!valor || typeof valor !== 'object' || valor.tipo !== 'despido' || !valor.campos || typeof valor.campos !== 'object') return null;
  const campos = clonarCampos(valor.campos);
  return { tipo: 'despido', campos };
}

function esComando(texto, patron) {
  return patron.test(NORMALIZAR(texto));
}

function detectarCampoEdicion(texto) {
  const t = NORMALIZAR(texto).replace(/^(?:editar|cambiar|corregir|modificar)\s+/u, '').trim();
  for (const [campo, alias] of Object.entries(EDIT_ALIASES)) {
    if (alias.some(nombre => t === nombre || t.includes(nombre))) return campo;
  }
  return null;
}

function esPreguntaAjena(texto) {
  const t = NORMALIZAR(texto);
  return CAMBIO_TEMA_RE.test(t) ||
    /^(?:[¿?]?\s*)?(?:que derechos|como demando|es legal|tengo derecho|me pueden despedir|necesito asesoria|que dice la ley|puedo demandar)\b/u.test(t);
}

function esEmergencia(texto) {
  const t = NORMALIZAR(texto).replace(/\bno (?:estoy|esta|estan|estamos) en (?:peligro|riesgo)\b/u, '');
  return URGENCIA_RE.test(t);
}

function esComandoPreparar(texto) {
  const t = NORMALIZAR(texto);
  return BARE_INTENT.test(t) || /\b(?:quiero|necesito|ayudame a) (?:preparar|redactar|hacer) (?:una )?demanda laboral\b/u.test(t);
}

function esComandoContinuar(texto) {
  return NORMALIZAR(texto) === NORMALIZAR(COMANDO_CONTINUAR);
}

function esComandoGuardar(texto) {
  const t = NORMALIZAR(texto);
  return t === NORMALIZAR(COMANDO_GUARDAR) || /^(?:guardar demanda|guardar mi borrador)$/u.test(t);
}

function esComandoRetomar(texto) {
  return NORMALIZAR(texto) === NORMALIZAR(COMANDO_RETOMAR) || /^retomar demanda guardada$/u.test(NORMALIZAR(texto));
}

function esComandoBorrar(texto) {
  return NORMALIZAR(texto) === NORMALIZAR(COMANDO_BORRAR) || /^borrar demanda guardada$/u.test(NORMALIZAR(texto));
}

function preguntaControl(campo) {
  const pregunta = PREGUNTAS[campo] || 'Escribe el dato ficticio o di “omitir”.';
  return respuesta(pregunta, ['Omitir']);
}

function textoRevision(campos) {
  const pendientes = descripcionPendientes(campos);
  return 'Revisa este borrador ficticio. Puedes decir “Editar hechos”, “Editar pruebas” o “Editar salario”, o escribir el nombre de otro campo para cambiarlo.\n\n' +
    (pendientes.length
      ? 'Pendientes para revisar: ' + pendientes.length + '. Consulta la lista completa en el borrador antes de usarlo.'
      : 'Los campos contestados aparecen en la vista previa. La revisión jurídica sigue pendiente.');
}

export function crearDemanda(dependencias = {}) {
  const obtenerPerfil = typeof dependencias.perfil === 'function' ? dependencias.perfil : () => null;
  let datos = null;
  let paso = null;
  let campoActual = null;
  let editando = false;
  let aliasPerfil = '';
  let ofertaAliasMostrada = false;
  let operacionPerfil = null;
  let pendienteRetomar = null;
  let epoch = 0;

  const perfilActual = () => {
    try { return obtenerPerfil() || null; } catch { return null; }
  };

  function siguientePregunta() {
    if (!datos) return respuesta('No hay un borrador activo. Escribe “Preparar demanda laboral” para ver el consentimiento de datos ficticios.', [COMANDO_INICIAR]);
    if (campoActual === 'nombre' && !ofertaAliasMostrada) {
      ofertaAliasMostrada = true;
      const nombre = perfilActual()?.nombre;
      if (typeof nombre === 'string' && nombre.trim()) {
        aliasPerfil = nombre.trim().slice(0, 100);
        paso = 'confirmar-alias';
        return respuesta(
          'Hay un alias guardado en Mi cuenta. Solo si es ficticio y quieres usarlo en esta demanda, confirma aquí. También puedes escribir otro nombre ficticio u omitir.',
          ['Usar mi alias ficticio en esta demanda', 'Escribir otro nombre ficticio', 'Omitir']
        );
      }
    }
    paso = 'entrevista';
    return preguntaControl(campoActual);
  }

  function mostrarRevision(texto = textoRevision(datos.campos)) {
    paso = 'revision';
    campoActual = null;
    editando = false;
    return respuesta(texto, [
      'Editar un dato',
      COMANDO_GUARDAR,
      COMANDO_CONTINUAR
    ], { bloques: armarBloques(datos.campos) });
  }

  function iniciarEntrevista() {
    datos = { tipo: 'despido', campos: vacio() };
    campoActual = CAMPOS[0];
    editando = false;
    ofertaAliasMostrada = false;
    paso = 'entrevista';
    return siguientePregunta();
  }

  function continuarBorrador() {
    if (!datos) return respuesta('No hay un borrador activo. Puedes empezar con datos ficticios o retomar uno guardado en Mi cuenta.', [COMANDO_INICIAR, COMANDO_RETOMAR]);
    if (paso === 'revision') return mostrarRevision();
    if (!campoActual) campoActual = CAMPOS[0];
    return siguientePregunta();
  }

  function iniciarGate() {
    paso = 'consentimiento';
    return respuesta(
      'Para este ejercicio usa solo datos ficticios. No escribas identificadores ni detalles reales o sensibles. No se envían a IA. ¿Continuamos?',
      ['Sí, solo usaré datos ficticios', 'No, cancelar']
    );
  }

  function crearPendiente() {
    paso = 'alcance';
    return respuesta(
      'Este borrador solo cubre un despido individual ordinario en una empresa privada. No determina competencia ni excepciones a la conciliación. Si hay otro tema o no estás seguro, no sigas aquí. ¿Aplica?',
      ['Sí, es empleo privado y despido individual ordinario', 'No o no estoy seguro']
    );
  }

  function comenzarNuevoTrasConsentimiento() {
    if (datos) {
      paso = 'confirmar-reemplazo';
      return respuesta(
        'Ya hay un borrador en esta pantalla. Para protegerlo, no lo reemplazaré sin una confirmación separada. ¿Quieres sustituirlo por uno nuevo? También puedes continuar el borrador actual.',
        ['Reemplazar el borrador y empezar otro', COMANDO_CONTINUAR, 'Cancelar']
      );
    }
    return iniciarEntrevista();
  }

  function opcionesAyudaCampo() {
    return ['Omitir', COMANDO_CONTINUAR, COMANDO_GUARDAR];
  }

  function responderDato(texto) {
    const valorOriginal = String(texto ?? '').trim();
    if (OMITIR_RE.test(NORMALIZAR(valorOriginal))) {
      datos.campos[campoActual] = '';
    } else {
      const limpio = campoSeguro(campoActual, valorOriginal);
      if (limpio === null) {
        const maximo = LIMITES[campoActual] || MAX_CAMPO;
        return respuesta('Ese dato supera el límite de ' + maximo + ' caracteres o contiene caracteres no permitidos. Escribe una versión ficticia más breve u omite el campo.', opcionesAyudaCampo());
      }
      datos.campos[campoActual] = limpio;
    }
    if (editando) {
      return mostrarRevision('Actualicé el campo solicitado. Revisa la vista previa ficticia.');
    }
    const indice = CAMPOS.indexOf(campoActual);
    campoActual = CAMPOS[indice + 1] || null;
    if (!campoActual) return mostrarRevision();
    return siguientePregunta();
  }

  function iniciarEdicion(texto) {
    const campo = detectarCampoEdicion(texto);
    if (!campo) {
      paso = 'elegir-campo-edicion';
      return respuesta('¿Qué campo quieres cambiar? Escribe su nombre, por ejemplo “editar tribunal”, “editar hechos”, “editar prestaciones” o “editar pruebas”.', [
        'Editar tribunal',
        'Editar hechos',
        'Editar pruebas',
        'Editar prestaciones',
        'Cancelar edición'
      ]);
    }
    campoActual = campo;
    editando = true;
    ofertaAliasMostrada = false;
    return siguientePregunta();
  }

  async function guardarBorrador() {
    if (!datos) return respuesta('No hay un borrador para guardar. Puedes continuar como visitante o preparar uno con datos ficticios.', [COMANDO_INICIAR]);
    const perfil = perfilActual();
    if (!perfil || typeof perfil.guardarDemanda !== 'function') {
      return respuesta('No necesitas una cuenta para seguir usando el borrador en esta pantalla. Para guardarlo cifrado y retomarlo otro día, abre Mi cuenta y luego vuelve con “Continuar mi borrador de demanda”.', ['Mi cuenta', COMANDO_CONTINUAR]);
    }
    operacionPerfil = { tipo: 'guardar', perfil, llave: perfil.llave || '' };
    paso = 'confirmar-guardar';
    const reemplaza = perfil.demanda
      ? 'Esta cuenta ya tiene una demanda guardada; la reemplazará si confirmas.'
      : 'El borrador se guardará cifrado en la cuenta.';
    return respuesta(
      reemplaza + ' Se guardarán los campos ficticios que proporcionaste, incluidos nombre, domicilios, salario, hechos, prestaciones y descripción de pruebas. No guardes si escribiste datos reales. ¿Confirmas?',
      ['Sí, guardar y continuar', 'Cancelar']
    );
  }

  function cuentaCoincide(operacion) {
    const perfil = perfilActual();
    return Boolean(perfil && operacion && perfil === operacion.perfil &&
      (!operacion.llave || !perfil.llave || perfil.llave === operacion.llave));
  }

  async function confirmarGuardar() {
    const intento = operacionPerfil;
    operacionPerfil = null;
    if (!datos || !cuentaCoincide(intento)) {
      paso = datos ? (campoActual ? 'entrevista' : 'revision') : null;
      return respuesta('No guardé nada porque la cuenta cambió. El borrador sigue en esta pantalla. Vuelve a pedir “Guardar mi demanda” para confirmar en la cuenta actual.', datos ? [COMANDO_GUARDAR, COMANDO_CONTINUAR] : []);
    }
    const token = epoch;
    try {
      const payload = { tipo: 'despido', campos: { ...datos.campos } };
      await intento.perfil.guardarDemanda(payload);
      if (token !== epoch) return respuesta('La operación terminó después de cerrar esta sesión. Revisa el estado de tu cuenta antes de volver a guardar.');
      paso = campoActual ? 'entrevista' : 'revision';
      return respuesta('Guardé el borrador ficticio en tu cuenta. Puedes retomarlo cuando vuelvas a iniciar sesión. La revisión jurídica sigue pendiente.', [COMANDO_CONTINUAR, COMANDO_BORRAR], { bloques: armarBloques(datos.campos) });
    } catch {
      paso = campoActual ? 'entrevista' : 'revision';
      return respuesta('No pude guardar el borrador. Sigue disponible en esta pantalla; puedes volver a intentarlo.', [COMANDO_GUARDAR, COMANDO_CONTINUAR], { bloques: armarBloques(datos.campos) });
    }
  }

  async function pedirRetomar() {
    const perfil = perfilActual();
    const guardada = limpiarDemandaGuardada(perfil?.demanda);
    if (!perfil || !guardada) {
      return respuesta(
        perfil ? 'Esta cuenta no tiene una demanda guardada.' : 'Abre Mi cuenta para retomar una demanda guardada. También puedes seguir como visitante con un borrador nuevo.',
        perfil ? [COMANDO_INICIAR] : ['Mi cuenta', COMANDO_INICIAR]
      );
    }
    if (datos) {
      pendienteRetomar = { datos: guardada, perfil, llave: perfil.llave || '' };
      paso = 'confirmar-retomar';
      return respuesta('Retomar esta demanda reemplazará el borrador que está en esta pantalla. No cambiará lo guardado en la cuenta. ¿Confirmas?', ['Sí, reemplazar con la demanda guardada', COMANDO_CONTINUAR, 'Cancelar']);
    }
    return cargarRetomada(guardada);
  }

  function cargarRetomada(demandaGuardada) {
    datos = demandaGuardada;
    ofertaAliasMostrada = true;
    campoActual = CAMPOS.find(campo => !datos.campos[campo]) || null;
    editando = false;
    paso = campoActual ? 'entrevista' : 'revision';
    if (!campoActual) return mostrarRevision('Retomé el borrador guardado. Revisa la vista previa antes de usarlo.');
    const siguiente = siguientePregunta();
    return respuesta(
      'Retomé tu borrador guardado. Seguimos desde el primer campo pendiente.\n\n' + siguiente.texto,
      siguiente.opciones,
      { bloques: armarBloques(datos.campos) }
    );
  }

  function confirmarRetomar() {
    const intento = pendienteRetomar;
    pendienteRetomar = null;
    if (!intento || !cuentaCoincide(intento)) {
      paso = datos ? 'revision' : null;
      return respuesta('La cuenta cambió. No reemplacé el borrador actual; vuelve a elegir la cuenta guardada.');
    }
    return cargarRetomada(intento.datos);
  }

  async function pedirBorrar() {
    const perfil = perfilActual();
    const tieneGuardada = Boolean(perfil?.demanda && typeof perfil?.guardarDemanda === 'function');
    if (!datos && !tieneGuardada) return respuesta('No hay una demanda activa ni guardada para borrar.', [COMANDO_INICIAR]);
    operacionPerfil = { tipo: 'borrar', perfil: tieneGuardada ? perfil : null, llave: perfil?.llave || '' };
    paso = 'confirmar-borrar';
    return respuesta(
      tieneGuardada
        ? 'Esto borrará el borrador de esta pantalla y la demanda guardada en la cuenta actual. No se puede deshacer. ¿Confirmas?'
        : 'Esto borrará el borrador de esta pantalla. No se puede deshacer. ¿Confirmas?',
      ['Sí, borrar mi demanda', 'Cancelar']
    );
  }

  async function confirmarBorrar() {
    const intento = operacionPerfil;
    operacionPerfil = null;
    if (intento?.perfil && !cuentaCoincide(intento)) {
      paso = datos ? 'revision' : null;
      return respuesta('La cuenta cambió. No borré la demanda guardada. El borrador en esta pantalla se conserva.', datos ? [COMANDO_CONTINUAR] : []);
    }
    try {
      if (intento?.perfil) await intento.perfil.guardarDemanda(null);
    } catch {
      paso = datos ? 'revision' : null;
      return respuesta('No pude borrar la demanda guardada. El borrador en esta pantalla se conserva.', datos ? [COMANDO_CONTINUAR] : []);
    }
    datos = null;
    campoActual = null;
    paso = null;
    pendienteRetomar = null;
    editando = false;
    return respuesta('Borré la demanda de esta pantalla y, si estaba guardada, de la cuenta actual. No la envié a ninguna autoridad.', [], { limpiarConversacion: true, pausarEntrevista: true });
  }

  function salirDeFlujo(texto) {
    const t = NORMALIZAR(texto);
    if (/^(?:cancelar|cancelar demanda|salir de la demanda|pausar demanda|terminar por ahora)$/u.test(t)) {
      operacionPerfil = null;
      pendienteRetomar = null;
      paso = datos ? 'pausada' : null;
      return respuesta(
        datos ? 'Pausé el borrador. No lo guardé. Cuando quieras, escribe “Continuar mi borrador de demanda”.' : 'Cancelé la entrevista. No guardé ningún dato.',
        datos ? [COMANDO_CONTINUAR] : [],
        { pausarEntrevista: true }
      );
    }
    return null;
  }

  function respuestaReal() {
    return respuesta('Esta demo solo acepta datos ficticios. No escribas información real, ni de terceros. No guardaré este mensaje ni lo enviaré a una IA. Si ya escribiste datos reales antes, usa “Borrar mi demanda” para quitarlos de esta pantalla.');
  }

  function respuestaEmergencia() {
    paso = datos ? 'pausada' : null;
    operacionPerfil = null;
    return respuesta('Si hay peligro inmediato en México, llama al 911 en cuanto sea seguro. No incluyas datos personales aquí. El borrador no se guardó.', [], { pausarEntrevista: true });
  }

  function salirAJuridico() {
    paso = datos ? 'pausada' : null;
    operacionPerfil = null;
    pendienteRetomar = null;
    return respuesta('Pausé el borrador. No enviaré este turno privado a orientación. Si quieres hacer una pregunta general, vuelve a escribirla sin datos personales.', [], { pausarEntrevista: true });
  }

  function procesarAlcance(texto) {
    const t = NORMALIZAR(texto);
    if (/^(?:no|no o no estoy seguro|no estoy seguro|no estoy segura|tengo duda|no es un caso ordinario)$/u.test(t) || SCOPE_OUT_RE.test(t)) {
      paso = datos ? 'pausada' : null;
      return respuesta('Este flujo demo solo cubre un despido individual ordinario en un empleo privado. No determiné conciliación, excepción o competencia. Consulta asesoría jurídica para los supuestos fuera del alcance.', [], { pausarEntrevista: true });
    }
    if (ACEPTAR_SCOPE_RE.test(t)) return comenzarNuevoTrasConsentimiento();
    return respuesta('Confirma el alcance solo si es un despido individual ordinario en el sector privado y no incluye esos asuntos especiales. Si no estás seguro, cancela y consulta asesoría jurídica.', [
      'Sí, es empleo privado y despido individual ordinario', 'No o no estoy seguro'
    ]);
  }

  function procesarEditarCampo(texto) {
    const campo = detectarCampoEdicion(texto);
    if (!campo) {
      if (/^(?:cancelar edicion|salir|cancelar)$/u.test(NORMALIZAR(texto))) return mostrarRevision();
      return respuesta('No reconocí ese campo. Escribe uno de los nombres controlados, como tribunal, nombre, salario, hechos o pruebas, o di “cancelar edición”.', ['Editar hechos', 'Editar pruebas', 'Cancelar edición']);
    }
    campoActual = campo;
    editando = true;
    ofertaAliasMostrada = true;
    return preguntaControl(campo);
  }

  async function responder(texto) {
    if (typeof texto !== 'string' || !texto.trim()) return null;
    const original = texto.trim();
    const normal = NORMALIZAR(original);

    if (esEmergencia(original)) return respuestaEmergencia();
    if (LLAVE_RE.test(original)) {
      return respuesta('Detecté una llave de acceso. No la mostré, no la guardé y no la envié a orientación. Usa el archivo de acceso desde Mi cuenta, no pegues la llave en el chat.');
    }
    if ((IDENTIFICADOR_RE.test(original) || CONTACTO_RE.test(original)) && paso === 'entrevista') {
      return respuesta('No incluyas CURP, RFC, NSS, identificaciones, teléfonos, correos ni números de contacto en esta demo. No guardé ese mensaje. Usa un dato ficticio sin identificadores u omite el campo.', ['Omitir']);
    }
    if (REAL_RE.test(normal)) return respuestaReal();

    if (esComandoPreparar(original)) return iniciarGate();
    if (esComandoContinuar(original)) return continuarBorrador();
    if (esComandoGuardar(original)) return guardarBorrador();
    if (esComandoRetomar(original)) return pedirRetomar();
    if (esComandoBorrar(original)) return pedirBorrar();

    const salida = salirDeFlujo(original);
    if (salida) return salida;
    if (paso && esPreguntaAjena(original)) return salirAJuridico();

    if (paso === 'consentimiento') {
      if (ACEPTAR_GATE_RE.test(normal)) return crearPendiente();
      if (/^(?:no|no, cancelar|no cancelar|cancelar)$/u.test(normal)) {
        paso = null;
        return respuesta('Cancelé la entrevista. No se empezó ni se guardó ninguna demanda.');
      }
      return respuesta('Para iniciar, confirma solo el uso de datos ficticios. No escribas detalles del caso en este paso.', ['Sí, solo usaré datos ficticios', 'No, cancelar']);
    }
    if (paso === 'alcance') return procesarAlcance(original);
    if (paso === 'confirmar-reemplazo') {
      if (/^(?:reemplazar el borrador y empezar otro|si reemplazar|sí reemplazar)$/u.test(normal)) {
        datos = null;
        campoActual = null;
        return iniciarEntrevista();
      }
      if (/^(?:continuar mi borrador de demanda|continuar)$/u.test(normal)) return continuarBorrador();
      if (/^(?:cancelar|no)$/u.test(normal)) {
        paso = datos ? 'revision' : null;
        return respuesta('Conservé el borrador anterior.', datos ? [COMANDO_CONTINUAR] : []);
      }
      return respuesta('Elige si quieres reemplazar el borrador, continuar el actual o cancelar.', ['Reemplazar el borrador y empezar otro', COMANDO_CONTINUAR, 'Cancelar']);
    }
    if (paso === 'confirmar-alias') {
      if (/^(?:usar mi alias ficticio en esta demanda|si, usar mi alias|sí, usar mi alias)$/u.test(normal)) {
        datos.campos.nombre = aliasPerfil;
        aliasPerfil = '';
        return finalizarDatoDirecto();
      }
      if (/^(?:escribir otro nombre ficticio|otro nombre)$/u.test(normal)) {
        aliasPerfil = '';
        paso = 'entrevista';
        return preguntaControl('nombre');
      }
      if (OMITIR_RE.test(normal)) {
        aliasPerfil = '';
        datos.campos.nombre = '';
        return finalizarDatoDirecto();
      }
      return respuesta('Elige usar el alias solo si es ficticio, escribe otro nombre ficticio u omite el campo.', ['Usar mi alias ficticio en esta demanda', 'Escribir otro nombre ficticio', 'Omitir']);
    }
    if (paso === 'confirmar-guardar') {
      if (/^(?:si, guardar y continuar|sí, guardar y continuar|confirmo guardar|guardar y continuar)$/u.test(normal)) return confirmarGuardar();
      if (/^(?:cancelar|no)$/u.test(normal)) {
        operacionPerfil = null;
        paso = datos ? 'revision' : null;
        return respuesta('No guardé ni reemplacé nada. El borrador sigue en esta pantalla.', datos ? [COMANDO_CONTINUAR] : []);
      }
      return respuesta('Confirma el guardado o cancélalo. No guardaré ningún dato sin confirmación.', ['Sí, guardar y continuar', 'Cancelar']);
    }
    if (paso === 'confirmar-retomar') {
      if (/^(?:si, reemplazar con la demanda guardada|sí, reemplazar con la demanda guardada|confirmo retomar)$/u.test(normal)) return confirmarRetomar();
      if (/^(?:cancelar|no)$/u.test(normal)) {
        pendienteRetomar = null;
        paso = datos ? 'revision' : null;
        return respuesta('No reemplacé el borrador actual.', datos ? [COMANDO_CONTINUAR] : []);
      }
      return respuesta('Confirma si quieres reemplazar el borrador de esta pantalla o cancela.', ['Sí, reemplazar con la demanda guardada', 'Cancelar']);
    }
    if (paso === 'confirmar-borrar') {
      if (/^(?:si, borrar mi demanda|sí, borrar mi demanda|confirmo borrar)$/u.test(normal)) return confirmarBorrar();
      if (/^(?:cancelar|no)$/u.test(normal)) {
        operacionPerfil = null;
        paso = datos ? 'revision' : null;
        return respuesta('No borré nada.', datos ? [COMANDO_CONTINUAR] : []);
      }
      return respuesta('Confirma el borrado o cancélalo. No borraré nada sin confirmación.', ['Sí, borrar mi demanda', 'Cancelar']);
    }
    if (paso === 'elegir-campo-edicion') return procesarEditarCampo(original);
    if (paso === 'revision') {
      if (/^(?:editar un dato|editar)$/u.test(normal)) return iniciarEdicion('');
      if (/^(?:terminar revision|no editar|listo)$/u.test(normal)) return respuesta('La vista previa queda en pantalla como borrador de práctica. No se presentó y requiere revisión jurídica.');
      const campo = detectarCampoEdicion(original);
      if (campo) {
        campoActual = campo;
        editando = true;
        ofertaAliasMostrada = true;
        paso = 'entrevista';
        return preguntaControl(campo);
      }
      return respuesta(textoRevision(datos.campos), ['Editar un dato', COMANDO_GUARDAR, COMANDO_CONTINUAR], { bloques: armarBloques(datos.campos) });
    }
    if (paso === 'entrevista') {
      if (!datos || !campoActual) return continuarBorrador();
      if (campoActual === 'nombre' && !ofertaAliasMostrada) return siguientePregunta();
      if (!editando && /^(?:guardar mi demanda|guardar demanda)$/u.test(normal)) return guardarBorrador();
      return responderDato(original);
    }
    if (paso === 'pausada') {
      if (!datos) return respuesta('No hay datos activos. Puedes empezar con un ejemplo ficticio.', [COMANDO_INICIAR]);
      return respuesta('El borrador sigue en esta pantalla. Para volver a la pregunta pendiente, escribe “Continuar mi borrador de demanda”. No lo he guardado.', [COMANDO_CONTINUAR, COMANDO_GUARDAR, COMANDO_BORRAR]);
    }
    if (!paso) {
      if (esComandoPreparar(original)) return iniciarGate();
      return null;
    }
    return null;
  }

  function finalizarDatoDirecto() {
    const indice = CAMPOS.indexOf(campoActual);
    campoActual = CAMPOS[indice + 1] || null;
    if (!campoActual) return mostrarRevision();
    return siguientePregunta();
  }

  function reiniciar() {
    epoch += 1;
    datos = null;
    paso = null;
    campoActual = null;
    editando = false;
    aliasPerfil = '';
    ofertaAliasMostrada = false;
    operacionPerfil = null;
    pendienteRetomar = null;
  }

  return {
    responder,
    reiniciar,
    get activa() { return paso !== null || datos !== null; }
  };
}

