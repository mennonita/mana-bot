// Esta conversación solo vive en el cierre de crearEscritor. Los bloques contienen texto plano.
const plegar = s => s.replace(/[áéíóúüñ]/gi, c => c.normalize('NFD')[0]).toLowerCase();
const DOCUMENTO = /\b(?:es[ck]rit[oa]s?|ecsrito|escirto|esrito|oficio|carta|solicitud|peticion|borrador|documento)\b/;
const SEGUIMIENTO = /\b(?:tramite|tramit[eé]s?|folio|expediente|seguimiento|estatus|solicitud|escrito)\b/;
const REDACTAR = /\b(?:redac?t\w*|redaktar\w*|escrib(?:ir|eme|ela|elo|e|as)|escriv\w*|prepar(?:a(?:r|me|s|lo|la)?|en|es)|genera\w*|elabor\w*|armame|hazme|hasme|hacerme|acerme|me (?:haces|armas)|crea(?:r|me|la|lo)?)\b/;
const PEDIDO = /\b(?:quiero|quisiera|necesito|ocupo|ayudame|me ayudas|me ayudes|me puedes ayudar|echame la mano|apoyame|haz|has|hacer|armar)(?:\s+(?:con|a|para|un|una|el|la|mi|este|esta|favor|simple)){0,5}\s+(?:es[ck]rit[oa]|escirto|esrito|ecsrito|carta|oficio|solicitud|documento|borrador|peticion|demanda|amparo|denuncia|apelacion|querella|contrato)\b/;
const AJENO = /\b(?:demanda|amparo|divorcio|apelacion|denuncia|querella|contestacion de demanda|recurso de revision|contrato|poder notarial|renuncia|carta poder|carta de recomendacion|devolucion de (?:un |mi |el )?(?:deposito|dinero)|reembolso|despido injustificado|solicitar (?:la )?custodia|pension alimenticia|carta de renuncia)\b/;
const URGENCIA = /\b(?:911|peligro (?:ahora|inmediato)|(?:me|nos|la|lo) (?:esta[n]? (?:golpeando|pegando|atacando|persiguiendo|amenazando)|(?:va|van) a matar|quiere[n]? matar)|amenaz\w* (?:de muerte|con (?:una? )?(?:arma|pistola|cuchillo))|(?:esta|estan) (?:golpeando|atacando|abusando de) (?:a )?(?:mi |una? |la |el )?(?:hij[oa]|nin[oa]|menor)|violencia (?:ahora|en este momento)|me quiero (?:morir|matar))\b/;
const CANCELAR = /^(?:ya\s+)?(?:cancel[ae](?:r)?|olvida|borra|descarta|deten|salir|sal|alto|para|dejalo|basta|no quiero (?:seguir|continuar)|mejor no|ya no|no quiero (?:el escrito|el borrador)|deja (?:el escrito|el borrador))(?:\s+(?:todo|esto|el escrito|el borrador|la carta|de aqui|por favor|con el escrito|de redactar))*[.! ]*$/;
const PREGUNTA = /^(?:[¿¡\s]*(?:y |pero )?(?:que|como|cuando|donde|cuanto|cual|quien|por que|es legal|tengo derecho|puedo|debo|me pueden|se puede|hay algun|hay un|es obligatorio|es necesario)\b)|\b(?:que (?:derechos|dice la ley)|articulo \d+|necesito asesoria|quiero saber (?:si puedo|mis derechos)|me detuv\w*|me despid\w*|me extorsion\w*)\b/;
const OFICINA = '(?:atencion (?:ciudadana|a la ciudadania)|oficialia|mesa de (?:partes|atencion)|ayuntamiento|oficina|direccion|departamento|secretaria|coordinacion|unidad|jefatura|instituto|delegacion|registro|catastro|tesoreria|ventanilla|municipio|alcaldia|comision|fiscalia|dif|imss|issste|sat|infonavit|conagua|semarnat|siapa|cfe|procuraduria|agencia|obras publicas|desarrollo urbano|transito|movilidad|licencias municipales|recaudadora)\\b';
const MESES = '(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)';
const FECHA = '(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{1,2}(?:ro)?\\s+(?:de\\s+)?' + MESES + '(?:\\s+(?:de(?:l)?\\s+)?\\d{4})?)';
const ENLACE = '(?:\\s+(?:(?:es|fue)(?:\\s+el)?|correct[oa]\\s+es|ahora\\s+es|al|a|por))?\\s*[:=#]?\\s*';
const CAMPOS = {
  nombre: [
    /\b(?:mi nombre(?: completo)?(?: correcto)?|el nombre (?:de la persona solicitante|del solicitante)|(?:cambia|corrige|pon) (?:el |mi )?nombre)\s*(?::|=|\bes\b|\ba\b|\bpor\b|\bcomo\b)\s*/g,
    /\b(?:me llamo|a (?:mi )?nombre de|nombre (?:de la persona solicitante|del solicitante))\s*[:=]?\s*/g,
    /\b(?:la persona solicitante|el solicitante|la solicitante)\s+(?:es|se llama)\s+/g,
    /\bnombre\s*[:=]\s*/g,
    /\bsoy\s+(?!el |la |de |una? )/g
  ],
  oficina: [
    /\b(?:dirigid[oa]|dir[ií]gelo|envialo|destinad[oa])\s+(?:a|al)\s*/g,
    /\b(?:destinatari[oa]|dependencia|instancia|oficina)\s*(?::|=|\bse llama\b|\bsera\b|\bes\b|\bahora es\b|\bpor\b|\ba\b)\s*/g,
    /\b(?:va|es|seria)\s+para\s+(?!saber|pedir|solicitar|consultar|conocer|ver|que)\b/g,
    new RegExp('\\b(?:ante|para|en|al|a)\\s+(?=(?:(?:el|la|los|las|al)\\s+)?' + OFICINA + ')','g')
  ],
  folio: [
    /\b(?:folio|expediente)\s+(?:de|del)\s+\S+\s+(?:a|por)\s+/g,
    new RegExp('\\b(?:folio|expediente)(?:\\s+(?:de (?:referencia|tramite|mi tramite)|n[uú]m(?:ero)?\\.?))?' + ENLACE, 'g')
  ],
  fecha: [
    new RegExp('\\b(?:fecha (?:de (?:presentacion|inicio|ingreso|entrega)|del tramite)|fecha|present(?:e|ado|ada)|ingres(?:e|ado|ada)|inici(?:e|ado|ada)|entreg(?:ue|ado|ada)|lo meti)' +
      '(?:\\s+(?:mi|el|la)\\s+(?:tramite|solicitud|documentacion))?' + ENLACE + '(?:el\\s+)?(?=' + FECHA + ')','g')
  ],
  peticion: [
    /\b(?:peticion|solicitud concreta|texto literal|texto exacto)\s*(?::|=|\bes\b|\ba\b|\bpor\b)\s*/g,
    /\b(?:agrega|anade|incluye|pon|escribe|dile)(?:le)?\s+(?:la frase\s+)?(?=(?:que|tambien|["«“]))/g,
    /\b(?:pide|pideles|pidan|pidiendo|para pedir(?:les)?|para solicitar(?:les)?|para preguntar(?:les)?)\s+/g,
    /\bpara\s+(?=que me (?:digan|expliquen|informen|indiquen|respondan))/g,
    /\bpara\s+(?=(?:saber|conocer|consultar)\s+(?:si|como|que|cuando|el estado|el estatus))/g,
    /\b(?=(?:solicito|pido|quiero que|quisiera que|quiero saber|necesito saber|me gustaria saber)\b)/g
  ],
  tramite: [/\b(?:mi |el )?tramite (?:es (?:de )?|de )/g],
  lugar: [/\b(?:lugar|localidad|municipio|entidad|estado)\s*(?::|=|\bes\b)\s*/g]
};
const CAMBIO = /\b(?:cambia\w*|corrig\w*|corregir|actualiz\w*|quita\w*|borra\w*|sustituy\w*|reemplaz\w*|agreg\w*|incluy\w*|pon(?:er(?:le)?|le)?|anade\w*)\b/;
const nombres = { oficina:'oficina', folio:'folio', expediente:'folio', fecha:'fecha', peticion:'peticion', lugar:'lugar', municipio:'lugar', tramite:'tramite', nombre:'nombre' };
const FIN_CAMPO = /[;\n]|,\s*¿|,(?=\s*(?:y\s+)?(?:mi\b|el\b|la\b|lo\b|con\b|que\b|folio|fecha|oficina|tr[aá]mite|quiero|solicito|pido|petici[oó]n|present|ingres|para\b|necesito))|[.!?](?=\s|$)|\s+(?:y\s+)?(?:(?:mi|el|la|con|del|de mi|con el|con mi|cuyo)\s+)?(?:folio\b|fecha\b|peticion\b|present(?:e|ad[oa])\b|ingres(?:e|ad[oa])\b|tramite de\b|quiero (?:que|saber)\b|para (?:pedir|solicitar|saber|conocer|consultar|preguntar)\b|(?:lo\s+)?(?:presente|inicie|ingrese)\b)/;
const CORTE_DATO = new RegExp('(?:,?\\s+(?:y\\s+)?(?:(?:mi |el |la )?nombre\\b|me llamo\\b|soy\\b|(?:mi |el )?folio\\b|(?:no|aun no|todavia no) (?:he recibido|me |tengo|hay)|(?:el|desde el|con fecha)\\s+' + FECHA + ')|,?\\s+y\\s+(?:la |lo )?(?:entregue|presente|ingrese)\\b)');
const NOMBRE = /^(?:[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*)(?:\s+[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*){0,8}$/u;
const frase = texto => texto.trim().replace(/[,;:\s]+$/u, '').trim();

function valor(clave, original, inicio) {
  let s = original.slice(inicio).trimStart();
  const comillas = s.match(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)/u);
  if (comillas) return comillas[1] ?? comillas[2] ?? comillas[3];
  if (clave === 'fecha') return s.match(new RegExp('^' + FECHA, 'iu'))?.[0] ?? '';
  if (clave === 'folio') {
    if (/^(?:es |el |n[uú]mero\s+|#)/i.test(s)) s = s.replace(/^(?:es |el |n[uú]mero\s+|#)+/i,'');
    const id = s.match(/^[\p{L}\p{N}][\p{L}\p{N}_./–-]*/u)?.[0].replace(/\.$/, '');
    return id && !/^(?:a|al|de|del|y|o|sin|ni|por|para|incorrecto|correcto|pendiente|es|no|aun|todavia|nuevo|anterior)$/i.test(plegar(id)) ? id : '';
  }
  const t = plegar(s);
  // La petición puede contener signos de interrogación. Un dato administrativo
  // en otra oración o tras una coma pertenece a su propio campo.
  const fin = clave === 'peticion'
    ? t.search(/(?:[.;!?\n]\s+|,\s*|\s+(?:y |con ))(?:(?:mi|el|la|lo|con|su)\s+)*(?:folio\b|expediente\b|fecha\b|oficina\b|destinatario\b|presente\b|ingrese\b|entregue\b|tramite fue\b)/)
    : t.search(FIN_CAMPO);
  let extraido = fin < 0 ? s : s.slice(0,fin);
  if (clave !== 'peticion') {
    const corte = plegar(extraido).search(CORTE_DATO);
    if (corte >= 0) extraido = extraido.slice(0,corte);
  }
  if (clave === 'nombre') extraido = extraido.split(/[,;\n]|\s+y\s+(?:vengo|necesito|quiero|solicito|vivo|tengo|entregué|presenté|mi\b)/iu)[0];
  const limpio = frase(extraido);
  return clave === 'nombre' && !NOMBRE.test(limpio) ? '' : limpio;
}

function peticionNatural(valor) {
  const t = plegar(valor);
  const generica = /^(?:(?:quiero|quisiera|necesito|me gustaria)\s+)?(?:(?:saber|conocer|consultar)\s+)?(?:como (?:va|esta|sigue|avanza|marcha)\b|(?:en )?que (?:etapa|estado)\b|(?:el|su) (?:estado|estatus|avance)\b)/;
  if (generica.test(t)) {
    const adicional = /\by (si|que|cuando)\s+/.exec(t);
    return adicional ? 'Quisiera saber ' + valor.slice(adicional.index + 2) : '';
  }
  if (/^que\b/.test(t)) return 'También solicito ' + valor;
  if (/^(?:saber|conocer|consultar)\b/.test(t)) return 'Quisiera ' + valor;
  return valor.charAt(0).toLocaleUpperCase('es-MX') + valor.slice(1);
}

function extraerClausula(original) {
  const t = plegar(original), datos = {};
  for (const [clave, patrones] of Object.entries(CAMPOS)) {
    for (const patron of patrones) {
      // matchAll crea su propio iterador. Los patrones compartidos no retienen la conversación.
      const coincidencias = [...t.matchAll(patron)];
      for (const m of coincidencias.reverse()) {
        const inicio = m.index + m[0].length;
        let v = valor(clave, original, inicio);
        if (clave === 'nombre' && m[0].trim() === 'soy' &&
            (!/^\p{Lu}/u.test(v) || !/^(?:\s*|.*[.;,!]\s*|.*\by\s+)$/u.test(t.slice(0,m.index)))) continue;
        const literal = patron === CAMPOS.peticion[0] || /^\s*["«“]/.test(original.slice(inicio));
        if (clave === 'peticion' && !literal) v = peticionNatural(v);
        if (v && !/^(?:mi|el|la|esa|esta|su)\s*$/i.test(v)) { datos[clave] = v; break; }
      }
      if (Object.hasOwn(datos,clave)) break;
    }
  }
  // En «lo presenté ante X con folio Y el 3 de mayo» la fecha no está pegada al verbo.
  if (!datos.fecha && !FECHA_OTRO_EVENTO.test(t) && /\b(?:presente|presentad[oa]|ingrese|ingresad[oa]|lo meti|inicie el tramite|entregue|entregad[oa])\b/.test(t)) {
    const fechas = [...t.matchAll(new RegExp('\\b' + FECHA + '\\b','g'))];
    if (fechas.length === 1) datos.fecha = original.slice(fechas[0].index, fechas[0].index + fechas[0][0].length);
  }
  const sin = t.match(/\b(?:no (?:tengo|recuerdo|se|conozco)|(?:no quiero|prefiero no) (?:dar|poner|incluir|compartir|decir)|sin|quita(?:le)?|borra(?:le)?|omite)\s+(?:el |la |mi )?(folio|expediente|fecha|oficina|peticion|lugar|nombre)\b/);
  if (sin) datos[nombres[sin[1]]] = '';
  return datos;
}

const FECHA_OTRO_EVENTO = /\b(?:nacimiento|naci|cumpleanos|cita|audiencia|plazo|venc(?:e|imiento)|limite|fecha de (?:resolucion|respuesta)|a mas tardar)\b/;
const DATO_TERCERO = /\b(?:(?:mi|su|un[ao]?) (?:herman[oa]|hij[oa]|amig[oa]|espos[oa]|pareja|madre|padre|papa|mama|vecin[oa]|companer[oa]|cliente|tia|tio|prima|primo)|(?:otra|tercera) persona|el funcionario|la funcionaria|el ejemplo|el caso ficticio)\b/;
const SUPUESTO = /\b(?:supongamos|por ejemplo|hipotetic\w*|quizas?|tal vez|creo que|podria ser|si (?:yo |mi |el |la |fuera|tuviera|tuviese|hubiera|presentara|presentase|entregara|me (?:dieran|diesen))|(?:me (?:recomiendan|sugirieron)|me dijeron) que)\b/;
const NEGADO = /\b(?:no (?:es (?:mi|el|la)|fue|(?:lo |la )?(?:entregue|presente|ingrese)|fui|me llamo|soy|es mi[oa]|me corresponde)|(?:folio|fecha|nombre|oficina) no (?:es|era|fue)|nunca (?:entregue|presente|ingrese|fui))\b/;

// Una oración puede mezclar dos expedientes. Conserva cada afirmación con su sujeto,
// y no partas folios con puntos ni una petición que la persona haya entrecomillado.
function clausulas(original) {
  const patron = /"[^"]*"|“[^”]*”|«[^»]*»|[.!?;]\s+|\n+|,?\s*\b(?:pero|y|,)\s+(?=(?:mi |yo |el folio|la fecha|la cita|el plazo|mi hermana|su |lo present|lo entreg|entregu|present[eé]))|,\s*(?=(?:mi |yo |(?:la|el) (?:cita|plazo|folio|fecha)|su ))|(?=¿)/giu;
  const partes = [];
  let inicio = 0;
  for (const m of original.matchAll(patron)) {
    if (/^["“«]/.test(m[0])) continue;
    // Preservar el punto al final de una frase, incluida la abreviatura «núm.».
    if (m[0][0] === '.' && /\b(?:num|núm|no|lic|ing|dr|dra|av|c)\.$/i.test(original.slice(inicio,m.index+1))) continue;
    const fin = m.index + (/^[.!?;]/.test(m[0]) ? 1 : 0);
    const parte = original.slice(inicio,fin).trim();
    if (parte) partes.push(parte);
    inicio = m.index + m[0].length;
  }
  const ultima = original.slice(inicio).trim();
  if (ultima) partes.push(ultima);
  return partes;
}

function extraer(original, historico = false) {
  const datos = {};
  for (const parte of clausulas(original)) {
    const q = plegar(parte);
    if (DATO_TERCERO.test(q) || SUPUESTO.test(q) || NEGADO.test(q)) continue;
    if (historico && (/[¿?]/.test(q) || AJENO.test(q) || PREGUNTA.test(q) ||
        /\b(?:deberia ir|puedo ir|puedo acudir|me recomiendan)\b/.test(q))) continue;
    const hechos = extraerClausula(parte);
    if (FECHA_OTRO_EVENTO.test(q) && !/\b(?:fecha de (?:presentacion|entrega|inicio)|(?:presente|entregue|ingrese) (?:el )?\d{1,4})\b/.test(q)) delete hechos.fecha;
    if (historico) {
      if (!/\b(?:oficina|dependencia|destinatari[oa]|tramite (?:esta )?en|present\w*|entreg\w*|ingres\w*|dirigid[oa]|lo meti|es para)\b/.test(q)) delete hechos.oficina;
      delete hechos.peticion;
    }
    Object.assign(datos,hechos);
  }
  return datos;
}

const CONFIRMAR = 'Preparar solicitud de seguimiento';
function escrito(datos) {
  const b = (tipo,texto) => ({tipo,texto});
  const bloques = [b('titulo','Solicitud de información sobre el estado de mi trámite'),
    b('normal', datos.oficina ? 'Destinatario: ' + datos.oficina : 'A quien corresponda:')];
  if (datos.folio) bloques.push(b('normal','Folio o expediente: ' + datos.folio));
  if (datos.fecha) bloques.push(b('normal','Fecha de presentación del trámite: ' + datos.fecha));
  if (datos.lugar) bloques.push(b('normal','Lugar indicado: ' + datos.lugar));
  if (datos.tramite) bloques.push(b('normal','Trámite: ' + datos.tramite));
  bloques.push(b('normal','Solicito que me informen en qué etapa se encuentra mi trámite.'),
    b('normal', datos.peticion || 'Agradeceré que me indiquen si hace falta algún documento o alguna acción de mi parte para continuar.'),
    b('normal','Atentamente,' + (datos.nombre ? '\n' + datos.nombre : '') + '\n\nFirma: ________________________'),
    b('aviso','Borrador para revisar antes de presentarlo.'));
  return bloques;
}

// Solo se toman turnos recientes de la persona sobre este trámite, nunca las respuestas del bot.
function antecedentes(historial) {
  const datos = {};
  for (const turno of historial.slice(-12)) {
    if (typeof turno?.pregunta !== 'string') continue;
    Object.assign(datos,extraer(turno.pregunta,true));
  }
  return datos;
}

export function crearEscritor({ obtenerNombre = () => '' } = {}) {
  let datos = null, recuperarAntecedentes = true;
  let permitePerfil = true;
  let usandoNombreDeCuenta = false;
  const esParaOtraPersona = /\b(?:para|de|a nombre de|en (?:nombre|representacion) de) (?:otra persona|(?:mi|un|una) (?:herman[oa]|madre|padre|mama|papa|hij[oa]|pareja|amig[oa]|cliente|abuel[oa]|vecin[oa]))\b/;
  const camposTramite = ['oficina','folio','fecha'];
  const datosTramite = origen => Object.fromEntries(camposTramite
    .filter(campo => typeof origen?.[campo] === 'string' && origen[campo].trim())
    .map(campo => [campo, origen[campo].trim()]));
  const borrador = () => ({
    bloques: escrito(datos), nombreEscrito: datos.nombre || '', datosTramite: datosTramite(datos)
  });
  const preguntas = {
    oficina:'¿En qué oficina entregaste tu solicitud?',
    folio:'¿Qué folio o número de expediente te dieron?',
    fecha:'¿En qué fecha la presentaste?',
    nombre:'¿Qué nombre quieres que aparezca al pie del escrito?'
  };
  const pendiente = () => Object.keys(preguntas).find(c => !Object.hasOwn(datos,c));
  function reiniciar() { datos = null; permitePerfil = true; usandoNombreDeCuenta = false; recuperarAntecedentes = true; }
  function responder(texto, historial = []) {
    if (typeof texto !== 'string' || !texto.trim()) return null;
    const original = texto.trim(), t = plegar(original);
    if (URGENCIA.test(t)) { reiniciar(); return null; }
    if (datos && CANCELAR.test(t)) {
      reiniciar();
      recuperarAntecedentes = false;
      return {texto:'Dejé el borrador. Puedes hacer otra pregunta.'};
    }
    // «Qué datos debo preparar para mi solicitud» pide orientación sobre requisitos.
    // Una petición explícita posterior («redáctame un escrito») sí inicia el borrador.
    const consultaRequisitos = /\b(?:que|cuales(?: son)?)\s+(?:los\s+)?(?:datos|documentos|requisitos|pasos)\b/.test(t) &&
      !/\b(?:redactame|preparame|hazme|escribeme|me ayudas con (?:un|el) escrito)\b/.test(t);
    if (consultaRequisitos && /^[¿\s]*(?:que|cuales)\b/.test(t)) { reiniciar(); return null; }
    const pide = ((DOCUMENTO.test(t) || AJENO.test(t)) && (REDACTAR.test(t) || PEDIDO.test(t))) || t === plegar(CONFIRMAR) ||
      /^(?:un |una )?(?:escrito|solicitud|carta|oficio) (?:de |para |sobre )/.test(t) ||
      /^(?:redacta(?:lo|la)|prepara(?:lo|la)|haz(?:lo|la))(?: por favor)?[.!]*$/.test(t) && (datos || historial.some(h => SEGUIMIENTO.test(plegar(h.pregunta || ''))));
    if (pide && AJENO.test(t) && !/\b(?:estado|seguimiento|estatus) de (?:mi|la|un[ao]?) (?:tramite|solicitud|expediente)\b/.test(t)) {
      reiniciar();
      return {texto:'Puedo redactar una solicitud para que una oficina te informe cómo va un trámite que ya presentaste. ¿Te sirve ese escrito?', opciones:[CONFIRMAR]};
    }
    if (!pide && !datos) return null;
    const cambios = extraer(original);
    const edicion = CAMBIO.test(t) && Object.keys(cambios).length > 0;
    if (!pide && !edicion && (PREGUNTA.test(t) || /\?\s*$/.test(t)) &&
        !/^(?:¿\s*)?(?:me (?:lo|la) (?:das|pasas)|pued[oe]s? (?:descargar|ver)|(?:me )?(?:das|pasas) (?:el|la) (?:pdf|word|borrador))\b/.test(t)) {
      reiniciar();
      return null;
    }
    const nuevo = !datos;
    if (nuevo) {
      datos = recuperarAntecedentes && Array.isArray(historial) ? antecedentes(historial) : {};
      permitePerfil = ![original, ...historial.map(turno => turno?.pregunta || '')].some(frase => esParaOtraPersona.test(plegar(frase)));
    }
    if (esParaOtraPersona.test(t)) {
      permitePerfil = false;
      if (usandoNombreDeCuenta) delete datos.nombre;
      usandoNombreDeCuenta = false;
    }
    const nombrePerfil = permitePerfil ? obtenerNombre() : '';
    if (!Object.hasOwn(datos,'nombre') && typeof nombrePerfil === 'string' && nombrePerfil.trim()) {
      datos.nombre = nombrePerfil.trim().slice(0,100);
      usandoNombreDeCuenta = true;
    }
    if (!nuevo && !Object.keys(cambios).length) {
      const campo = pendiente();
      if (DATO_TERCERO.test(t) || SUPUESTO.test(t) || NEGADO.test(t)) {
        return {texto:'Conservé los datos de tu trámite. ' + (campo ? preguntas[campo] : 'Puedes descargar esta versión o decirme qué dato tuyo quieres cambiar.'), ...borrador()};
      }
      const usarAsi = /\b(?:descarg\w*|word|pdf|dejalo asi|asi esta bien|usar asi|sin (?:mas|esos) datos|omitir todo|omite todo)\b/.test(t);
      const omitir = /^(?:(?:prefiero |quiero )?(?:omitir(?:lo|la)?|salt(?:ar|a)(?:lo|la)?|pasar)|paso|siguiente|no (?:lo |la )?(?:se|tengo|recuerdo|conozco)|(?:no quiero|prefiero no) (?:dar|compartir|decir|poner)(?:lo|la)?|sin (?:ese |ese otro )?dato)[.! ]*$/u.test(t);
      if (usarAsi) {
        for (const c of Object.keys(preguntas)) if (!Object.hasOwn(datos,c)) cambios[c] = '';
      } else if (omitir && campo) cambios[campo] = '';
      else if (new RegExp('^(?:el )?(' + FECHA + ')[.]?$','i').test(t)) cambios.fecha = original.replace(/^el\s+/iu,'').replace(/\.$/u,'');
      else if (/^(?=.*\d)[\p{L}\p{N}][\p{L}\p{N}_/–-]+$/u.test(original)) cambios.folio = original;
      else if (new RegExp('^(?:(?:el|la) )?' + OFICINA).test(t)) cambios.oficina = original;
      else if (!pide && !/\b(?:asi|borrador|listo|gracias|muestr\w*|verlo)\b/.test(t)) {
        if (AJENO.test(t) || /\b(?:derech\w*|asesoria|denunci\w*|despid\w*|amenaz\w*|deteni\w*|orientacion|otra pregunta|otro tema)\b/.test(t)) {
          reiniciar(); return null;
        }
        const valorLibre = original.replace(/[.!]$/u,'').trim();
        if (campo === 'nombre' && NOMBRE.test(valorLibre) && !/^(?:no|prefiero|quiero|cambia|me equivoque|dime|necesito)\b/.test(t)) cambios.nombre = valorLibre;
        else if (campo === 'oficina' && valorLibre.length <= 160 && !/[¿?;\n]/.test(valorLibre) && !/^(?:cambia|agrega|no|necesito|quiero|me equivoque)\b/.test(t)) cambios.oficina = valorLibre;
        else if (campo === 'folio' && /^[\p{L}\p{N}][\p{L}\p{N}._/-]{1,99}$/u.test(valorLibre)) cambios.folio = valorLibre;
        else return {texto: campo ? preguntas[campo] + ' También puedes decir «omitir» o descargarlo así.' : 'Puedo cambiar cualquier dato. Dime, por ejemplo, «mi folio es…».', ...borrador()};
      }
    }
    if (!nuevo && datos.peticion && cambios.peticion && /\b(?:agrega|anade|incluye)(?:le)?\b/.test(t)) {
      cambios.peticion = datos.peticion + '\n' + cambios.peticion;
    }
    if (Object.hasOwn(cambios,'nombre')) usandoNombreDeCuenta = false;
    Object.assign(datos,cambios);
    const falta = pendiente();
    const inicio = nuevo ? 'Aquí tienes tu escrito.' : 'Aquí tienes la versión actualizada.';
    return {texto: falta ? inicio + ' ' + preguntas[falta] + ' Puedes decir «omitir» o descargarlo así.' :
      inicio + ' Puedes descargarlo en Word o PDF y firmarlo a mano.', ...borrador()};
  }
  function retomar(tramite) {
    const guardado = datosTramite(tramite);
    if (!Object.keys(guardado).length) return null;
    reiniciar();
    datos = guardado;
    return responder(CONFIRMAR);
  }
  return {responder,reiniciar,retomar};
}
