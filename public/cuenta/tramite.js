const guardar = 'Guardar este trámite';
const retomar = 'Retomar mi trámite guardado';
const olvidar = 'Olvidar mi trámite guardado';
const confirmar = 'Confirmar que quiero guardarlo';
const borrar = 'Confirmar que quiero olvidarlo';
const cancelar = 'Cancelar el cambio al trámite';
const normalizar = s => s.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/[.!]+$/,'');
const campos = {oficina:'Oficina', folio:'Folio', fecha:'Fecha de presentación'};

export function crearAccionesTramite({ perfil, recuperar }) {
  let actual = null, pendiente = null;
  function verBorrador(datos) {
    const entradas = Object.keys(campos).filter(k=>typeof datos?.[k] === 'string' && datos[k].trim());
    actual = entradas.length ? Object.fromEntries(entradas.map(k=>[k,datos[k]])) : null;
    pendiente = null;
  }
  function opciones() {
    return actual ? [guardar] : [];
  }
  function menu() {
    return perfil()?.activa && perfil().tramite ? [retomar, olvidar] : [];
  }
  function limpiar() { actual = null; pendiente = null; }
  async function responder(texto) {
    const t = normalizar(texto);
    const cuenta = perfil();
    const salida = (texto, opciones=[]) => ({ flujo:'tramite', texto, opciones });
    if (t === normalizar(cancelar)) {
      pendiente = null;
      return salida('Dejé el trámite guardado como estaba.');
    }
    if (/^(?:quiero )?(?:guardar|recordar) (?:este|mi|el) tramite(?: en mi cuenta)?$/.test(t)) {
      if (!actual) return salida('Primero prepara el escrito que quieres guardar.');
      if (!cuenta?.activa) return salida('Abre Mi cuenta o crea una en el chat. Después puedes guardar los datos de este escrito.', ['Mi cuenta']);
      const resumen = Object.entries(actual).map(([campo, v])=>campos[campo]+': '+v).join('\n');
      pendiente = { operacion:'guardar', datos:{...actual}, cuenta:cuenta.llave };
      const pregunta = cuenta.tramite ? '¿Quieres reemplazar tu trámite guardado con estos datos?' : '¿Quieres guardar estos datos en tu cuenta para retomarlos otro día?';
      return salida(pregunta+'\n\n'+resumen,[confirmar,cancelar]);
    }
    if (/^(?:quiero )?(?:retomar|recuperar|continuar|abrir) (?:mi|el|este|con mi) tramite(?: guardado)?$/.test(t)) {
      pendiente = null;
      if (!cuenta?.activa) return salida('Abre tu cuenta para retomar el trámite que guardaste.', ['Mi cuenta']);
      if (!cuenta.tramite) return salida('Tu cuenta aún no tiene un trámite guardado.');
      return await recuperar(cuenta.tramite);
    }
    if (/^(?:quiero )?(?:olvidar|borrar|eliminar) (?:mi|el|este) tramite(?: guardado)?$/.test(t)) {
      if (!cuenta?.activa || !cuenta.tramite) return salida('No hay un trámite guardado en esta cuenta.');
      pendiente = {operacion:'olvidar',cuenta:cuenta.llave};
      return salida('¿Quieres borrar de tu cuenta la oficina, el folio y la fecha de este trámite? Tu nombre seguirá guardado.',[borrar,cancelar]);
    }
    if (t !== normalizar(confirmar) && t !== normalizar(borrar)) return null;
    const op = t === normalizar(confirmar) ? 'guardar' : 'olvidar';
    if (!cuenta?.activa || pendiente?.operacion !== op || pendiente.cuenta !== cuenta.llave) {
      return salida('Vuelve a elegir el trámite que quieres guardar u olvidar.');
    }
    const intento = pendiente;
    pendiente = null;
    try {
      await cuenta.guardarTramite(op === 'guardar' ? intento.datos : null);
      return salida(op === 'guardar' ? 'Guardé este trámite. La próxima vez puedes pedirme «retomar mi trámite guardado».' : 'Borré el trámite guardado de tu cuenta.');
    } catch (error) {
      return salida(error?.status === 409 ? 'El trámite cambió en otro dispositivo. Vuelve a abrir tu cuenta antes de guardar.' : 'No pude guardar el cambio. Tu borrador sigue en esta pantalla.');
    }
  }
  return { verBorrador, responder, opciones, menu, limpiar };
}
