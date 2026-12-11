const CODIGO_LLAVE = /^MANA1-[A-Za-z0-9_-]{43}$/u;
const BUSCAR_LLAVE = /MANA1-[A-Za-z0-9_-]{43}/u;
const HAY_MARCADOR_LLAVE = /MANA1-/iu;

const crearAccion = (id, texto) => ({ id, texto });
const respuesta = (texto, acciones = [], extras = {}) => ({
  flujo: 'cuenta',
  texto,
  acciones,
  ...extras
});
const normalizar = texto => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '')
  .toLocaleLowerCase('es-MX').trim();
const esSi = texto => /^(?:si|sí|de acuerdo|confirmo|adelante|guardar|crear|eliminar|cerrar)[.! ]*$/iu.test(normalizar(texto));
const esNo = texto => /^(?:no|ahora no|mejor no|cancelar|cancel)[.! ]*$/iu.test(normalizar(texto));
const esSinNombre = texto => /^(?:sin nombre|sin alias|omitir|prefiero no ponerlo|ninguno|ninguna)[.! ]*$/iu.test(normalizar(texto));
const esConsultaLegal = texto => /[¿?]/u.test(texto) || /\b(?:orientacion juridica|consulta legal|tengo derecho|que hago|qué hago|me pueden despedir|puedo denunciar|cambiando de tema|otra pregunta)\b/iu.test(texto);
const esAyudaDeCuenta = texto => {
  const t = normalizar(texto);
  return /\b(?:alias|nombre|privacidad|conversacion|preguntas juridicas|correo|telefono|llave|clave|recuperar|recuperacion|dispositivo compartido|dispositivo personal|cuenta opcional|sin cuenta)\b/u.test(t) &&
    (/[¿?]/u.test(texto) || /\b(?:puedo|puede|puedes|como|que|para que|sirve|guarda|guardar|usar|uso)\b/u.test(t));
};
const respuestaEmergencia = () => respuesta(
  'Si hay peligro inmediato, llama al 911 ahora si puedes hacerlo sin aumentar el riesgo. Ve a un lugar seguro y busca a alguien de confianza. No compartas aquí nombres ni llaves de acceso.',
  [],
  { limpiarConversacion: true, urgente: true, ocultarPregunta: true }
);
const esEmergencia = texto => {
  const t = normalizar(texto);
  const sinNegaciones = t.replace(/\bno (?:estoy|estamos|esta|estan|estas|se encuentra|se encuentran) en (?:peligro|riesgo)\b/g, '');
  return /\ben (?:peligro|riesgo) (?:ahora(?: mismo)?|ahorita|en este momento)\b/.test(sinNegaciones) ||
    /\b(?:me esta(?:n)? (?:golpeando|pegando|atacando)|(?:esta|estan) (?:golpeando|atacando|abusando de) (?:a )?(?:mi |un[ao]? |el |la )?(?:hij[oa]|nin[oa]|menor)|(?:me |nos |lo |la )?(?:va|van) a matar(?:me|nos|lo|la)?|peligro inmediato|(?:me |nos )?amenaza(?:n)? (?:con (?:un |una )?(?:arma|cuchillo|pistola)|de muerte (?:ahora|ahorita))|llama(?:r)? al 911|marca(?:r)? al 911)\b/.test(sinNegaciones);
};

export function extraerLlaveCuenta(texto) {
  return String(texto ?? '').match(BUSCAR_LLAVE)?.[0] || '';
}

export function contieneMarcadorLlave(texto) {
  return HAY_MARCADOR_LLAVE.test(String(texto ?? ''));
}

export function crearOnboardingCuenta(dependencias = {}) {
  let perfil;
  let cargaPerfil;
  let inicializacion;
  let paso = null;
  let epoch = 0;
  let nombrePendiente = '';
  let nombreEscritoPendiente = '';
  let llavePendiente = '';
  let ofertaOmitida = false;
  let suprimirEventoLocal = false;

  function respuestaMenu() {
    if (perfil?.activa) {
      paso = 'menu-perfil';
      return respuesta(
        'Tu cuenta puede conservar el nombre o alias que elijas para futuros escritos y, solo si tú lo eliges, un trámite con oficina, fecha de presentación y folio. También puedes guardar un borrador de demanda por despido con datos ficticios. No guarda tus preguntas jurídicas ni el chat general.',
        [
          crearAccion('change-name', 'Cambiar el alias para futuros escritos'),
          crearAccion('remember', 'Recordar en este dispositivo personal'),
          crearAccion('logout', 'Cerrar cuenta y borrar esta conversación'),
          crearAccion('delete', 'Eliminar cuenta')
        ]
      );
    }
    paso = 'menu';
    return respuesta(
      'Mi cuenta es opcional. Puede conservar un nombre o alias para futuros escritos y, solo si tú lo eliges, un trámite con oficina, fecha de presentación y folio. También puedes guardar un borrador de demanda por despido con datos ficticios. No guarda tus preguntas jurídicas ni el chat general. Puedes seguir como visitante.',
      [
        crearAccion('create', 'Crear cuenta'),
        crearAccion('open', 'Abrir una cuenta'),
        crearAccion('guest', 'Seguir como visitante')
      ]
    );
  }

  async function obtenerPerfil() {
    if (perfil) return perfil;
    if (!cargaPerfil) {
      cargaPerfil = (async () => {
        let crearPerfil = dependencias.crearPerfil;
        if (typeof crearPerfil !== 'function') {
          ({ crearPerfil } = await import('./cliente.js'));
        }
        if (typeof crearPerfil !== 'function') throw new TypeError('No está disponible crearPerfil.');
        const instancia = crearPerfil();
        if (!instancia || typeof instancia.crear !== 'function' ||
            typeof instancia.abrir !== 'function' ||
            typeof instancia.guardar !== 'function' ||
            typeof instancia.eliminar !== 'function' ||
            typeof instancia.cerrar !== 'function' ||
            typeof instancia.recordar !== 'function' ||
            typeof instancia.restaurar !== 'function') {
          throw new TypeError('El perfil de cuenta no tiene la interfaz esperada.');
        }
        perfil = instancia;
        return perfil;
      })().catch(error => {
        cargaPerfil = undefined;
        throw error;
      });
    }
    return cargaPerfil;
  }

  async function inicializar() {
    try {
      const store = await obtenerPerfil();
      if (!inicializacion) {
        inicializacion = (async () => {
          if (!store.activa) {
            try { await store.restaurar(); } catch { /* Se puede seguir como visitante. */ }
          }
          return true;
        })();
      }
      return await inicializacion;
    } catch {
      return false;
    }
  }

  function limpiarPaso() {
    epoch += 1;
    paso = null;
    nombrePendiente = '';
    nombreEscritoPendiente = '';
    llavePendiente = '';
  }

  function cerrarEvento(event) {
    void event;
    limpiarPaso();
    if (!suprimirEventoLocal) dependencias.onCierreExterno?.();
  }

  if (dependencias.window?.addEventListener) {
    dependencias.window.addEventListener('mana-cuenta-cerrada', cerrarEvento);
  } else if (globalThis.window?.addEventListener) {
    globalThis.window.addEventListener('mana-cuenta-cerrada', cerrarEvento);
  }

  function descargarLlave() {
    if (!perfil?.activa || !perfil.llave) throw new Error('No hay una llave disponible.');
    if (typeof dependencias.descargarLlave === 'function') {
      dependencias.descargarLlave(perfil.llave);
      return;
    }
    const archivo = new Blob([perfil.llave + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'mana-bot-clave-de-acceso.txt';
    enlace.hidden = true;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function avisarRecordar() {
    paso = 'recordar';
    return respuesta(
      '¿Quieres que esta cuenta se recuerde en este dispositivo? Elige esa opción solo si es un dispositivo personal al que solo tú tienes acceso. Si lo compartes, elige “Solo esta sesión” y cierra la cuenta al terminar.',
      [
        crearAccion('remember', 'Recordar en este dispositivo personal'),
        crearAccion('session-only', 'Solo esta sesión')
      ]
    );
  }



  async function crearCuenta(nombre, inicio) {
    const token = inicio ?? epoch;
    const store = await obtenerPerfil();
    await store.crear(nombre);
    if (token !== epoch) {
      suprimirEventoLocal = true;
      try { store.cerrar(); } finally { suprimirEventoLocal = false; }
      return null;
    }
    await store.recordar(false);
    paso = 'acceso-creado';
    nombrePendiente = '';
    nombreEscritoPendiente = '';
    return respuesta(
      'La cuenta quedó abierta solo en esta sesión. No guarda conversaciones ni preguntas jurídicas. La llave permite volver a abrirla en otro dispositivo.',
      [
        crearAccion('download-key', 'Descargar clave de acceso'),
        crearAccion('session-only', 'Seguir solo en esta sesión')
      ]
    );
  }

  async function abrirConLlave(llave) {
    const token = epoch;
    const store = await obtenerPerfil();
    await store.abrir(llave);
    if (token !== epoch) {
      suprimirEventoLocal = true;
      try { store.cerrar(); } finally { suprimirEventoLocal = false; }
      return null;
    }
    await store.recordar(false);
    llavePendiente = '';
    nombreEscritoPendiente = '';
    const confirmacion = avisarRecordar();
    confirmacion.texto = 'La cuenta quedó abierta solo en esta sesión. ¿Quieres recordarla en este dispositivo personal? Tus preguntas jurídicas no se añaden al perfil.';
    confirmacion.limpiarConversacion = true;
    return confirmacion;
  }

  async function abrirArchivo(contenido) {
    if (paso !== 'abrir-archivo') return respuesta('Primero elige “Abrir una cuenta” desde Mi cuenta.');
    const llave = String(contenido ?? '').trim();
    if (!CODIGO_LLAVE.test(llave)) {
      return respuesta(
        'El archivo no contiene una llave válida. No mostré ni envié su contenido. Puedes elegir el archivo correcto o cancelar.',
        [crearAccion('pick-key-file', 'Seleccionar otro archivo'), crearAccion('cancel', 'Cancelar')]
      );
    }
    try {
      const opened = await abrirConLlave(llave);
      return opened || respuesta('La operación se canceló. Puedes intentar de nuevo desde Mi cuenta.');
    } catch (error) {
      const message = error?.status === 404
        ? 'No encontramos una cuenta con esa llave. Revisa el archivo e inténtalo de nuevo.'
        : 'No pude abrir la cuenta. Revisa la llave e inténtalo de nuevo.';
      return respuesta(message, [crearAccion('pick-key-file', 'Seleccionar otro archivo'), crearAccion('cancel', 'Cancelar')]);
    }
  }



  async function ofrecerNombreEscrito(nombre) {
    const limpio = typeof nombre === 'string' ? nombre.trim() : '';
    if (!limpio || limpio.length > 100 || ofertaOmitida || paso) return null;
    if (!await inicializar()) return null;
    if (!perfil?.activa && !perfil) return null;
    if (perfil?.nombre) return null;
    nombreEscritoPendiente = limpio;
    paso = 'oferta-nombre-escrito';
    return respuesta(
      perfil.activa
        ? '¿Quieres guardar el nombre que ya aparece en este escrito únicamente para futuros escritos? No lo volveré a pedir.'
        : '¿Quieres guardar el nombre que ya aparece en este escrito únicamente para futuros escritos en una cuenta opcional? No lo volveré a pedir.',
      [
        crearAccion('save-draft-name', 'Guardar este nombre solo para futuros escritos'),
        crearAccion('skip-draft-name', 'No guardar')
      ]
    );
  }

  async function guardarNombreDeEscrito() {
    const nombre = nombreEscritoPendiente;
    if (!nombre) return respuesta('No hay un nombre de escrito pendiente para guardar.');
    if (perfil?.activa) {
      await perfil.guardar(nombre);
      paso = null;
      nombreEscritoPendiente = '';
      return respuesta('El nombre quedó guardado únicamente para futuros escritos.');
    }
    paso = 'crear-con-nombre-escrito';
    return respuesta(
      'Crearé una cuenta opcional para guardar únicamente el nombre que ya aparece en este escrito y usarlo en futuros escritos. No guardaré esta conversación ni preguntas jurídicas. ¿Confirmas?',
      [crearAccion('confirm-create-draft-name', 'Crear cuenta y guardar este nombre'), crearAccion('cancel-draft-name', 'Cancelar')]
    );
  }

  async function ejecutarAccion(id) {
    try {
      if (!await inicializar()) return respuesta('Mi cuenta no está disponible ahora. Puedes seguir como visitante sin interrupción.');
      const store = await obtenerPerfil();

      if (id === 'create' && paso === 'menu') {
        paso = 'crear-nombre';
        nombrePendiente = '';
        return respuesta(
          '¿Qué nombre o alias quieres guardar para usarlo únicamente en futuros escritos? No necesitas usar tu nombre legal. Puedes elegir “Sin nombre”.',
          [crearAccion('skip-name', 'Sin nombre'), crearAccion('cancel', 'Cancelar')]
        );
      }
      if (id === 'skip-name' && paso === 'crear-nombre') {
        nombrePendiente = '';
        paso = 'confirmar-creacion';
        return respuesta(
          'Crearás una cuenta cifrada. Guardará el nombre o alias que elijas y, solo si tú lo eliges, un trámite con oficina, fecha de presentación y folio. También puedes guardar un borrador de demanda por despido con datos ficticios. No guardará preguntas jurídicas ni el chat general. ¿Confirmas?',
          [crearAccion('confirm-create', 'Crear cuenta'), crearAccion('change-name', 'Elegir un alias'), crearAccion('cancel', 'Cancelar')]
        );
      }
      if (id === 'change-name' && (paso === 'crear-nombre' || paso === 'confirmar-creacion' || paso === 'menu-perfil')) {
        paso = 'renombrar';
        nombrePendiente = '';
        return respuesta(
          'Escribe el nombre o alias que quieres usar únicamente en futuros escritos. No necesitas usar tu nombre legal. Puedes responder “Sin nombre”.',
          [crearAccion('skip-name', 'Sin nombre'), crearAccion('cancel', 'Cancelar')]
        );
      }
      if (id === 'confirm-create' && paso === 'confirmar-creacion') {
        return await crearCuenta(nombrePendiente, epoch);
      }
      if (id === 'confirm-create-draft-name' && paso === 'crear-con-nombre-escrito') {
        return await crearCuenta(nombreEscritoPendiente, epoch);
      }
      if (id === 'open' && paso === 'menu') {
        paso = 'abrir-archivo';
        return respuesta(
          'Selecciona tu archivo de acceso. La llave permite abrir la cuenta; si el dispositivo es compartido, no la recuerdes y cierra la cuenta al terminar.',
          [crearAccion('pick-key-file', 'Seleccionar archivo de acceso'), crearAccion('cancel', 'Cancelar')]
        );
      }
      if (id === 'pick-key-file' && paso === 'abrir-archivo') return { efecto: 'seleccionar-archivo' };
      if (id === 'download-key' && paso === 'acceso-creado') {
        try { descargarLlave(); } catch {
          return respuesta('No pude descargar la llave. La cuenta sigue abierta solo en esta sesión. Puedes intentarlo otra vez o continuar sin recordarla.',
            [crearAccion('download-key', 'Intentar descargar la clave'), crearAccion('session-only', 'Solo esta sesión')]);
        }
        return avisarRecordar();
      }
      if (id === 'remember' && (paso === 'recordar' || paso === 'menu-perfil')) {
        await store.recordar(true);
        paso = null;
        return respuesta('La cuenta se recordará en este dispositivo. Esta opción es solo para un dispositivo personal al que solo tú accedes.');
      }
      if (id === 'session-only' && (paso === 'recordar' || paso === 'acceso-creado')) {
        await store.recordar(false);
        paso = null;
        return respuesta('La cuenta seguirá abierta solo durante esta sesión. Si compartes este dispositivo, ciérrala antes de irte.');
      }
      if (id === 'guest' && paso === 'menu') {
        limpiarPaso();
        return respuesta('Seguirás como visitante. La cuenta es opcional; puedes abrirla desde Mi cuenta cuando quieras.');
      }
      if (id === 'rename-confirm' && paso === 'confirmar-renombre') {
        await store.guardar(nombrePendiente);
        nombrePendiente = '';
        paso = 'menu-perfil';
        return respuesta('El nombre quedó guardado únicamente para futuros escritos.', [
          crearAccion('change-name', 'Cambiar el alias para futuros escritos'),
          crearAccion('logout', 'Cerrar cuenta y borrar esta conversación'),
          crearAccion('delete', 'Eliminar cuenta')
        ]);
      }
      if (id === 'delete' && paso === 'menu-perfil') {
        paso = 'confirmar-eliminar';
        return respuesta(
          'Eliminar la cuenta borrará el perfil cifrado, incluido el alias y cualquier dato de trámite que hayas elegido guardar. No se podrá recuperar. ¿Confirmas?',
          [crearAccion('confirm-delete', 'Sí, eliminar la cuenta'), crearAccion('cancel-delete', 'No, conservarla')]
        );
      }
      if (id === 'confirm-delete' && paso === 'confirmar-eliminar') {
        suprimirEventoLocal = true;
        try { await store.eliminar(); } finally { suprimirEventoLocal = false; }
        limpiarPaso();
        return respuesta('La cuenta se eliminó. La conversación visible se borrará también.', [], { limpiarConversacion: true });
      }
      if (id === 'cancel-delete' && paso === 'confirmar-eliminar') {
        paso = 'menu-perfil';
        return respuesta('La cuenta sigue abierta y no se eliminó.', [
          crearAccion('change-name', 'Cambiar el alias para futuros escritos'),
          crearAccion('logout', 'Cerrar cuenta y borrar esta conversación'),
          crearAccion('delete', 'Eliminar cuenta')
        ]);
      }
      if (id === 'logout' && paso === 'menu-perfil') {
        suprimirEventoLocal = true;
        try { store.cerrar(); } finally { suprimirEventoLocal = false; }
        limpiarPaso();
        return respuesta('La cuenta se cerró. La conversación visible se borrará; la visita podría seguir en el historial del navegador.', [], { limpiarConversacion: true });
      }
      if (id === 'save-draft-name' && paso === 'oferta-nombre-escrito') return await guardarNombreDeEscrito();
      if (id === 'skip-draft-name' && paso === 'oferta-nombre-escrito') {
        nombreEscritoPendiente = '';
        paso = null;
        ofertaOmitida = true;
        return respuesta('De acuerdo. No guardaré ese nombre para futuros escritos.');
      }
      if (id === 'cancel-draft-name' && paso === 'crear-con-nombre-escrito') {
        nombreEscritoPendiente = '';
        paso = null;
        ofertaOmitida = true;
        return respuesta('No creé la cuenta ni guardé el nombre.');
      }
      if (id === 'cancel') {
        limpiarPaso();
        return respuesta('Cancelé la configuración de cuenta. Puedes seguir como visitante cuando quieras.');
      }
      return respuesta('Elige una de las opciones de Mi cuenta o continúa como visitante.');
    } catch {
      return respuesta('No pude completar esa acción de cuenta. Tus preguntas jurídicas siguen disponibles como visitante.');
    }
  }

  function validarNombre(valor) {
    const limpio = typeof valor === 'string' ? valor.trim() : '';
    if (esSinNombre(limpio)) return '';
    if (!limpio) return null;
    if ([...limpio].length > 100 || /[\p{Cc}\p{Cs}\u2028\u2029]/u.test(limpio) || contieneMarcadorLlave(limpio)) return null;
    return limpio;
  }

  async function responder(texto) {
    const limpio = String(texto ?? '').trim();
    if (!limpio) return null;
    if (esEmergencia(limpio)) {
      limpiarPaso();
      return respuestaEmergencia();
    }
    if (esAyudaDeCuenta(limpio)) {
      return respuesta('El alias es opcional y solo se usa en futuros escritos. Las preguntas jurídicas se atienden en el chat general; no se agregan al perfil. Puedes seguir con la cuenta, cambiar de tema o cancelar.');
    }
    if (paso === 'oferta-nombre-escrito') {
      if (esSi(limpio)) return ejecutarAccion('save-draft-name');
      if (esNo(limpio)) return ejecutarAccion('skip-draft-name');
      nombreEscritoPendiente = '';
      paso = null;
      ofertaOmitida = true;
      return null;
    }
    if (!paso) return null;
    if (esConsultaLegal(limpio)) {
      limpiarPaso();
      return null;
    }
    if (/^(?:cancelar|cancel|salir|seguir como visitante)$/iu.test(normalizar(limpio))) {
      limpiarPaso();
      return respuesta('Cancelé la configuración de cuenta. Puedes seguir como visitante cuando quieras.');
    }

    if (paso === 'crear-nombre' || paso === 'renombrar') {
      const nombre = validarNombre(limpio);
      if (nombre === null) return respuesta('Usa un nombre o alias de hasta 100 caracteres, en una sola línea. No pegues una llave de acceso. Puedes responder “Sin nombre”.', [
        crearAccion('skip-name', 'Sin nombre'), crearAccion('cancel', 'Cancelar')
      ]);
      nombrePendiente = nombre;
      paso = paso === 'renombrar' ? 'confirmar-renombre' : 'confirmar-creacion';
      return respuesta(
        paso === 'confirmar-renombre'
          ? '¿Confirmas que guarde este alias únicamente para futuros escritos?'
          : 'Crearás una cuenta cifrada. Guardará el nombre o alias que elijas y, solo si tú lo eliges, un trámite con oficina, fecha de presentación y folio. También puedes guardar un borrador de demanda por despido con datos ficticios. No guardará preguntas jurídicas ni el chat general. ¿Confirmas?',
        paso === 'confirmar-renombre'
          ? [crearAccion('rename-confirm', 'Guardar alias'), crearAccion('change-name', 'Cambiar alias'), crearAccion('cancel', 'Cancelar')]
          : [crearAccion('confirm-create', 'Crear cuenta'), crearAccion('change-name', 'Cambiar alias'), crearAccion('cancel', 'Cancelar')]
      );
    }

    if (paso === 'confirmar-creacion' || paso === 'confirmar-renombre' || paso === 'crear-con-nombre-escrito' || paso === 'confirmar-eliminar') {
      if (esSi(limpio)) {
        const id = paso === 'confirmar-renombre' ? 'rename-confirm'
          : paso === 'confirmar-eliminar' ? 'confirm-delete'
            : paso === 'crear-con-nombre-escrito' ? 'confirm-create-draft-name' : 'confirm-create';
        return ejecutarAccion(id);
      }
      if (esNo(limpio)) return ejecutarAccion(paso === 'confirmar-eliminar' ? 'cancel-delete' : 'cancel');
      return respuesta('Para continuar, elige “Sí, confirmar” o “Cancelar”.', [
        crearAccion(paso === 'confirmar-eliminar' ? 'confirm-delete' : paso === 'confirmar-renombre' ? 'rename-confirm' : 'confirm-create', 'Confirmar'),
        crearAccion(paso === 'confirmar-eliminar' ? 'cancel-delete' : 'cancel', 'Cancelar')
      ]);
    }

    if (paso === 'recordar') {
      if (esSi(limpio)) return ejecutarAccion('remember');
      if (esNo(limpio)) return ejecutarAccion('session-only');
    }
    if (paso === 'acceso-creado') {
      if (/\b(?:descargar|llave|archivo|clave)\b/iu.test(limpio)) return ejecutarAccion('download-key');
      if (esNo(limpio) || /\b(?:solo esta sesion|temporal)\b/iu.test(normalizar(limpio))) return ejecutarAccion('session-only');
    }
    if (paso === 'oferta-nombre-escrito') {
      if (esSi(limpio)) return ejecutarAccion('save-draft-name');
      if (esNo(limpio)) return ejecutarAccion('skip-draft-name');
    }
    return respuesta('Elige una opción de Mi cuenta o escribe “Cancelar” para salir.');
  }



  async function llavePegada(texto) {
    if (!contieneMarcadorLlave(texto)) return null;
    if (esEmergencia(texto)) {
      limpiarPaso();
      return respuestaEmergencia();
    }
    const llave = extraerLlaveCuenta(texto);
    if (!llave) {
      limpiarPaso();
      return respuesta('Detecté texto con formato de llave, pero está incompleto. No lo mostraré ni lo enviaré a orientación. Puedes seguir como visitante.');
    }
    llavePendiente = llave;
    paso = 'confirmar-llave-pegada';
    return respuesta(
      'Reconocí una llave de acceso y no la mostré ni la envié a orientación. ¿Quieres abrir la cuenta solo durante esta sesión?',
      [crearAccion('open-pasted-key', 'Abrir cuenta en esta sesión'), crearAccion('discard-pasted-key', 'Descartar llave')]
    );
  }

  async function action(id) {
    if (id === 'open-pasted-key' && paso === 'confirmar-llave-pegada') {
      const llave = llavePendiente;
      llavePendiente = '';
      return abrirConLlave(llave);
    }
    if (id === 'discard-pasted-key' && paso === 'confirmar-llave-pegada') {
      limpiarPaso();
      return respuesta('Descarté la llave. No la mostré ni la envié a orientación. Puedes seguir como visitante.');
    }
    return ejecutarAccion(id);
  }

  return {
    inicializar,
    iniciar: async () => {
      if (!await inicializar()) return respuesta('Mi cuenta no está disponible ahora. Puedes seguir como visitante sin interrupción.', [crearAccion('guest', 'Seguir como visitante')]);
      return respuestaMenu();
    },
    responder,
    accion: action,
    abrirArchivo,
    llavePegada,
    contieneMarcadorLlave,
    extraerLlaveCuenta,
    quitarLlaveCuenta: texto => String(texto ?? '').replace(/MANA1-[^\s<>"'\x60]+/giu, '[llave omitida]'),
    esEmergencia,
    ofrecerNombreEscrito,
    cancelar: limpiarPaso,
    get enCurso() { return paso !== null; },
    get perfil() { return perfil || null; },
    get activa() { return Boolean(perfil?.activa); },
    get nombre() { return typeof perfil?.nombre === 'string' ? perfil.nombre : ''; }
  };
}

