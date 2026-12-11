// La llave de recuperación contiene 32 bytes aleatorios. Solo su derivado de acceso viaja al servidor.
const RECORDADA = 'mana-cuenta-llave-v1';
const AVISO = 'mana-cuenta-salida-v1';
const CODIGO = /^MANA1-([A-Za-z0-9_-]{43})$/;
const utf8 = new TextEncoder();
const decodificar = new TextDecoder('utf-8',{fatal:true});

function base64(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/u,'');
}
function bytesDe(valor, max) {
  if (typeof valor !== 'string' || !valor || valor.length > max || !/^[\w-]+$/u.test(valor))
    throw new Error('El formato de la cuenta no es válido.');
  const raw = atob(valor.replaceAll('-','+').replaceAll('_','/'));
  const bytes = Uint8Array.from(raw,c => c.charCodeAt(0));
  if (base64(bytes) !== valor) throw new Error('El formato de la cuenta no es válido.');
  return bytes;
}
function validarNombre(valor) {
  if (typeof valor !== 'string' || [...valor].length > 100 || /[\p{Cc}\p{Cs}\u2028\u2029]/u.test(valor))
    throw new Error('Escribe un nombre de hasta 100 caracteres en una sola línea.');
  return valor.trim();
}
const limitesTramite = {oficina:160,folio:100,fecha:64};
function validarTramite(valor) {
  if (valor === null) return null;
  if (!valor || typeof valor !== 'object' ||
      ![Object.prototype,null].includes(Object.getPrototypeOf(valor)) ||
      Reflect.ownKeys(valor).some(campo => !Object.hasOwn(limitesTramite,campo)))
    throw new Error('El trámite solo admite oficina, folio y fecha.');
  const limpio = {};
  for (const [campo,limite] of Object.entries(limitesTramite)) {
    if (!Object.hasOwn(valor,campo)) continue;
    const texto = valor[campo];
    if (typeof texto !== 'string' || [...texto].length > limite || /[\p{Cc}\p{Cs}\u2028\u2029]/u.test(texto))
      throw new Error('Revisa el dato de ' + campo + ': usa una línea de hasta ' + limite + ' caracteres.');
    if (texto.trim()) limpio[campo] = texto.trim();
  }
  return Object.keys(limpio).length ? limpio : null;
}
const camposDemanda = new Set([
  'tribunal','nombre','domicilioActor','patron','domicilioPatron','actividad','puesto','ingreso','salario',
  'despido','hechos','prestaciones','pruebas','conciliacion','juicioPrevio','representacion','anexos'
]);
function objetoSimple(valor) {
  return valor !== null && typeof valor === 'object' && [Object.prototype,null].includes(Object.getPrototypeOf(valor));
}
function validarDemanda(valor) {
  if (valor === null) return null;
  if (!objetoSimple(valor) || Reflect.ownKeys(valor).length !== 2 ||
      !Object.hasOwn(valor,'tipo') || valor.tipo !== 'despido' || !Object.hasOwn(valor,'campos') || !objetoSimple(valor.campos))
    throw new Error('Revisa el formato del borrador de demanda.');
  const campos = {};
  for (const campo of Reflect.ownKeys(valor.campos)) {
    if (!camposDemanda.has(campo)) throw new Error('El borrador contiene un campo desconocido.');
    const texto = valor.campos[campo];
    const limite = campo === 'hechos' || campo === 'pruebas' ? 1400 : 450;
    if (typeof texto !== 'string' || texto.length > limite * 2 || [...texto].length > limite ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\p{Cs}]/u.test(texto))
      throw new Error('Revisa el campo ' + campo + ' de la demanda. Admite hasta ' + limite + ' caracteres.');
    campos[campo] = texto;
  }
  return {tipo:'despido',campos};
}
async function derivar(llave) {
  const m = typeof llave === 'string' && llave.trim().match(CODIGO);
  if (!m) throw new Error('Revisa la llave de recuperación.');
  const bytes = bytesDe(m[1],43);
  let base;
  try { base = await crypto.subtle.importKey('raw',bytes,'HKDF',false,['deriveKey','deriveBits']); }
  finally { bytes.fill(0); }
  const parametros = uso => ({name:'HKDF',hash:'SHA-256',salt:utf8.encode('mana-bot/cuenta/v1'),info:utf8.encode(uso)});
  const [clave, acceso, aviso] = await Promise.all([
    crypto.subtle.deriveKey(parametros('perfil-cifrado'),base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']),
    crypto.subtle.deriveBits(parametros('acceso-api'),base,256),
    crypto.subtle.deriveBits(parametros('aviso-local'),base,256)
  ]);
  return {llave:m[0],clave,acceso:base64(new Uint8Array(acceso)),aviso:base64(new Uint8Array(aviso))};
}
const algoritmo = (iv, version) => ({
  name:'AES-GCM', iv, tagLength:128, additionalData:utf8.encode('mana-bot/cuenta/perfil/v1/' + version)
});
const MAX_CIFRADO = 16 * 1024;
const BYTES_ETIQUETA = 16;
async function cifrar({nombre,tramite,demanda}, clave, version) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const perfil = {nombre};
  if (tramite) perfil.tramite = tramite;
  if (demanda) perfil.demanda = demanda;
  const bytes = utf8.encode(JSON.stringify(perfil));
  if (bytes.byteLength + BYTES_ETIQUETA > MAX_CIFRADO)
    throw new Error('El perfil completo supera los 16 KB. Acorta los datos antes de guardar.');
  const contenido = await crypto.subtle.encrypt(algoritmo(iv,version),clave,bytes);
  return {iv:base64(iv),contenido:base64(new Uint8Array(contenido))};
}
async function descifrar(cuenta, respuesta) {
  try {
    const {version,paquete} = respuesta;
    if (!Number.isSafeInteger(version) || version < 1) throw Error();
    const iv = bytesDe(paquete.iv,16), datos = bytesDe(paquete.contenido,Math.ceil(MAX_CIFRADO * 4 / 3));
    if (iv.length !== 12 || datos.length < BYTES_ETIQUETA || datos.length > MAX_CIFRADO) throw Error();
    const claro = await crypto.subtle.decrypt(algoritmo(iv,version),cuenta.clave,datos);
    const perfil = JSON.parse(decodificar.decode(claro));
    if (!perfil || !Object.hasOwn(perfil,'nombre') ||
        Object.keys(perfil).some(campo => campo !== 'nombre' && campo !== 'tramite' && campo !== 'demanda')) throw Error();
    return {version,nombre:validarNombre(perfil.nombre),tramite:validarTramite(perfil.tramite ?? null),
      demanda:validarDemanda(perfil.demanda ?? null)};
  } catch { throw new Error('No se pudo verificar el perfil cifrado.'); }
}

export function crearPerfil({ventana = globalThis.window, enviar = globalThis.fetch} = {}) {
  let sesion = null, pendiente = null, canal;
  try {
    if (ventana?.BroadcastChannel) canal = new ventana.BroadcastChannel(AVISO);
  } catch { /* El evento storage también permite avisar a las otras pestañas. */ }
  const almacen = () => { try { return ventana?.localStorage; } catch { return null; } };
  function recordada() { try { return almacen()?.getItem(RECORDADA) || ''; } catch { return ''; } }
  function olvidar(llave) {
    if (llave && recordada() === llave) almacen().removeItem(RECORDADA);
  }
  function anunciar(aviso) {
    try { if (canal) { canal.postMessage(aviso); return; } } catch { /* Usar la señal alternativa. */ }
    try {
      const storage = almacen();
      // La señal efímera no es una llave ni permite abrir o descifrar la cuenta.
      storage?.setItem(AVISO,aviso);
      storage?.removeItem(AVISO);
    } catch { /* El cierre en esta pestaña siempre se completa. */ }
  }
  function limpiar(compartir) {
    const anterior = sesion;
    const intento = pendiente;
    sesion = null;
    pendiente = null;
    intento?.control.abort();
    try { olvidar(anterior?.llave || intento?.llave); }
    finally {
      if (compartir && (anterior?.aviso || intento?.aviso)) anunciar(anterior?.aviso || intento.aviso);
      ventana?.dispatchEvent(new Event('mana-cuenta-cerrada'));
    }
  }
  function cierreRemoto(aviso) {
    if (typeof aviso !== 'string' || !/^[\w-]{43}$/u.test(aviso)) return;
    if (sesion?.aviso === aviso || pendiente?.aviso === aviso) limpiar(false);
    else pendiente?.cierres.add(aviso);
  }
  canal?.addEventListener('message',e => cierreRemoto(e.data));
  ventana?.addEventListener('storage',e => { if (e.key === AVISO) cierreRemoto(e.newValue); });

  function vigente(op) {
    if (op !== pendiente) throw new Error('La operación de cuenta se canceló.');
  }
  async function ejecutar(tarea) {
    if (pendiente) throw new Error('Espera a que termine la operación de cuenta.');
    const op = {control:new AbortController(),cierres:new Set()};
    pendiente = op;
    const espera = setTimeout(() => op.control.abort(), 12000);
    try { return await tarea(op); }
    finally {
      clearTimeout(espera);
      if (pendiente === op) pendiente = null;
    }
  }
  async function solicitar(op,cuenta,body) {
    vigente(op);
    op.aviso = cuenta.aviso;
    if (op.cierres.has(cuenta.aviso)) throw new Error('La cuenta se cerró en otra pestaña.');
    const res = await enviar('/api/cuenta',{
      method:'POST', mode:'same-origin', credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json',Authorization:'Bearer ' + cuenta.acceso},
      body:JSON.stringify(body),signal:op.control.signal
    });
    vigente(op);
    if (!res.ok) {
      const texto = {404:'No se encontró esta cuenta.',409:'El perfil cambió. Vuelve a abrirlo con tu llave antes de continuar.'};
      throw Object.assign(new Error(texto[res.status] || 'No se pudo completar la operación de cuenta.'),{status:res.status});
    }
    return res.json();
  }
  async function abrirCon(op,llave,crear,nombre) {
    op.llave = llave;
    const cuenta = await derivar(llave);
    const carga = crear ? {accion:'crear',paquete:await cifrar({nombre},cuenta.clave,1)} : {accion:'leer'};
    const res = await solicitar(op,cuenta,carga);
    const perfil = await descifrar(cuenta,res);
    if (crear && (perfil.version !== 1 || perfil.nombre !== nombre || perfil.tramite !== null || perfil.demanda !== null)) throw new Error('No se pudo verificar el perfil creado.');
    vigente(op);
    if (sesion && sesion.llave !== cuenta.llave) olvidar(sesion.llave);
    sesion = {...cuenta,...perfil};
  }
  async function guardarPerfil(op,cuenta,cambios) {
    const {nombre,tramite,demanda} = {...cuenta,...cambios};
    const version = cuenta.version + 1;
    const paquete = await cifrar({nombre,tramite,demanda},cuenta.clave,version);
    const res = await solicitar(op,cuenta,{accion:'guardar',version:cuenta.version,paquete});
    const confirmado = await descifrar(cuenta,res);
    if (confirmado.version !== version || confirmado.nombre !== nombre ||
        JSON.stringify(confirmado.tramite) !== JSON.stringify(tramite) ||
        JSON.stringify(confirmado.demanda) !== JSON.stringify(demanda))
      throw new Error('No se pudo verificar el perfil guardado.');
    vigente(op);
    sesion = {...cuenta,...confirmado};
  }
  return {
    get activa() { return sesion !== null; },
    get nombre() { return sesion?.nombre || ''; },
    get tramite() { return sesion?.tramite ? {...sesion.tramite} : null; },
    get demanda() { return sesion?.demanda ? {tipo:sesion.demanda.tipo,campos:{...sesion.demanda.campos}} : null; },
    get llave() { return sesion?.llave || ''; },
    crear(nombre = '') {
      return ejecutar(async op => {
        const limpio = validarNombre(nombre);
        const llave = 'MANA1-' + base64(crypto.getRandomValues(new Uint8Array(32)));
        await abrirCon(op,llave,true,limpio);
      });
    },
    abrir(llave) { return ejecutar(op => abrirCon(op,llave,false)); },
    async restaurar() {
      const llave = recordada();
      if (!llave) return false;
      try {
        await ejecutar(op => abrirCon(op,llave,false));
        return true;
      } catch (error) {
        if (error.status === 404) olvidar(llave);
        throw error;
      }
    },
    guardar(nombre) {
      return ejecutar(op => {
        const cuenta = sesion;
        if (!cuenta) throw new Error('Abre tu cuenta antes de guardar.');
        return guardarPerfil(op,cuenta,{nombre:validarNombre(nombre)});
      });
    },
    guardarTramite(tramite) {
      return ejecutar(op => {
        const cuenta = sesion;
        if (!cuenta) throw new Error('Abre tu cuenta antes de guardar.');
        return guardarPerfil(op,cuenta,{tramite:validarTramite(tramite)});
      });
    },
    guardarDemanda(demanda) {
      return ejecutar(op => {
        const cuenta = sesion;
        if (!cuenta) throw new Error('Abre tu cuenta antes de guardar.');
        return guardarPerfil(op,cuenta,{demanda:validarDemanda(demanda)});
      });
    },
    eliminar() {
      return ejecutar(async op => {
        const cuenta = sesion;
        if (!cuenta) throw new Error('Abre tu cuenta antes de eliminarla.');
        const res = await solicitar(op,cuenta,{accion:'eliminar',version:cuenta.version});
        vigente(op);
        if (res?.eliminada !== true) throw new Error('No se pudo confirmar la eliminación.');
        limpiar(true);
      });
    },
    recordar(elegido) {
      if (typeof elegido !== 'boolean') throw new TypeError('Indica si quieres recordar la cuenta en este dispositivo.');
      if (!elegido) { olvidar(sesion?.llave || recordada()); return; }
      if (!sesion) throw new Error('Abre tu cuenta antes de recordarla.');
      try {
        const storage = almacen();
        if (!storage) throw Error();
        storage.setItem(RECORDADA,sesion.llave);
      } catch { throw new Error('El navegador no pudo recordar la cuenta en este dispositivo.'); }
    },
    cerrar() { limpiar(true); }
  };
}
