// El catálogo público se reutiliza por aislado. Las preguntas y sus resultados viven solo en la petición.
const catalogos = new WeakMap();
const vigentes = "d.estado_catalogo IN ('listado_vigente_federal','listado_estatal')";
const aptas = vigentes + " AND d.familia != 'Periódico Oficial' AND p.calidad='texto'";
const norm = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const compactar = s => s.replace(/\s+/g, ' ').trim();
const limites = (s, n) => s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') : s;
const vacias = new Set(('acerca ahora algo algun alguna algunos ante años aqui articulo articulos caso como corresponde cual cuales cuando cuanto cuantos de decir del derecho derechos dice dicen donde dos duda esa ese esta estado este federal fue hacer han hay informacion jalisco leyes los mas mexicana mexico mis muy necesito nos nueva obtener otro para pero pide podria puede podria pueden ayudar podrias ayudame explicarme dice dime por pregunta pueden puedo que quien quiero saber segun ser sobre son soy sus tengo tiene tienen tras una uno uso ver').split(' '));
const palabras = s => [...new Set(norm(s).match(/[a-z]{3,36}/g) || [])].filter(w => !vacias.has(w));
const claves = [
  { re: /\baguinaldo\b/, doc: 'mx-lft', term: 'aguinaldo' },
  { re: /\bvacacion(?:es)?\b/, doc: 'mx-lft', term: 'vacaciones' },
  { re: /\b(?:despid\w*|despido|corrieron del trabajo)\b/, doc: 'mx-lft', term: 'despido' },
  { re: /\b(?:tiempo extra|horas? extras?)\b/, doc: 'mx-lft', term: 'extraordinari' },
  { re: /\bsalario minimo\b/, doc: 'mx-lft', term: 'salario mínimo' },
  { re: /\b(?:imputad[oa]|guardar silencio|presuncion de inocencia)\b/, doc: 'mx-cnpp', term: 'imputado' },
];
const alias = new Map([
  ['ley laboral', 'mx-lft'], ['ley del trabajo', 'mx-lft'], ['ley de amparo', 'mx-lamp'], ['constitucion mexicana', 'mx-cpeum'],
  ['constitucion federal', 'mx-cpeum'], ['ley del imss', 'mx-lss'],
  ['codigo civil de jalisco', 'Código Civil del Estado de Jalisco'],
  ['codigo penal de jalisco', 'Código Penal para el Estado Libre y Soberano de Jalisco'],
  ['constitucion de jalisco', 'Constitución Política del Estado de Jalisco'],
]);
const federalHosts = ['www.diputados.gob.mx', 'diputados.gob.mx'];
const jalHosts = ['congresoweb.congresojal.gob.mx', 'apiperiodico.jalisco.gob.mx', 'info.jalisco.gob.mx'];

function urlPagina(doc, pagina) {
  try {
    const url = new URL(doc.url);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !(doc.jurisdiccion === 'MX' ? federalHosts : jalHosts).includes(url.hostname)) return null;
    url.hash = 'page=' + pagina;
    return url.href;
  } catch {
    return null;
  }
}

async function filas(db, sql, valores) {
  return (await db.prepare(sql).bind(...valores).all()).results;
}
async function catalogo(db) {
  if (!catalogos.has(db)) {
    const docs = await filas(db, 'SELECT d.id,d.jurisdiccion,d.titulo,d.url FROM documentos d WHERE ' +
      vigentes + " AND d.familia != 'Periódico Oficial'", []);
    catalogos.set(db, docs.map(d => ({ ...d, nombre: compactar(norm(d.titulo).replace(/[^\p{L}\d]+/gu, ' ')) })));
  }
  return catalogos.get(db);
}

function mencion(consulta, docs) {
  const t = ' ' + norm(consulta).replace(/[^\p{L}\d]+/gu, ' ').trim() + ' ';
  const incluye = frase => t.includes(' ' + frase + ' ');
  const completos = docs.filter(d => incluye(d.nombre) ||
    (/^mx-[a-z][a-z0-9]{2,}$/.test(d.id) && incluye(d.id.slice(3))));
  if (completos.length) return completos.sort((a, b) => b.nombre.length - a.nombre.length)[0];
  for (const [nombre, objetivo] of alias) {
    if (incluye(nombre)) return docs.find(d => d.id === objetivo || d.titulo === objetivo);
  }
  // Varias leyes locales abrevian «del Estado Libre y Soberano de Jalisco» simplemente a «de Jalisco».
  if (/\b(?:ley|codigo|constitucion|reglamento)\b/.test(t)) {
    const jalisco = docs.filter(d => d.jurisdiccion === 'MX-JAL' &&
      incluye(d.nombre.replace(/ (?:del|para el) estado (?:libre y soberano )?de jalisco$/, '')));
    if (jalisco.length === 1) return jalisco[0];
  }
  return null;
}

function referencia(texto) {
  const m = norm(texto).match(/\b(?:art(?:iculo)?\.?)\s*(\d{1,5})(?:[º°o](?=\W|$))?(?:(?:\.\s*|\s+)(bis|ter|quater|quinquies)\b|\s*[-–]\s*([a-z])\b)?/);
  return m && [m[1], m[2] || m[3]].filter(Boolean).join(' ');
}
function secciones(texto) {
  const inicios = [...texto.matchAll(/^[ \t]*art[íi]culo[ \t]+(\d{1,5})(?:[º°o](?=[\s.:-]|$))?(?:(?:\.[ \t]*|[ \t]+)(bis|ter|qu[áa]ter|quinquies)\b|[ \t]*[-–][ \t]*([a-z])\b)?(?=[ \t]*(?:[.:]|[-–](?![a-z0-9])|$))/gimu)].filter(m => m[0].trimStart().startsWith('A'));
  return inicios.map((m, i) => ({
    articulo: [m[1], norm(m[2] || m[3] || '')].filter(Boolean).join(' '),
    inicio: m.index, texto: texto.slice(m.index, inicios[i + 1]?.index), cerrado: Boolean(inicios[i + 1])
  }));
}
function limpiar(texto, doc) {
  // Un título de capítulo después del último párrafo ya pertenece al artículo siguiente.
  const cuerpo = texto.trimEnd().replace(/(?:^|\n)[ \t]*(?:CAP[IÍ]TULO|T[IÍ]TULO|LIBRO|SECCI[ÓO]N)[ \t]+(?:[IVXLC]+\b|PRIMER[OA]?\b|SEGUND[OA]\b|TERCER[OA]?\b)[^\n.]{0,75}(?:\n[ \t]*[\p{L} ,]{1,100})?$/iu, '');
  return cuerpo.split('\n').filter(linea => {
    const s = compactar(norm(linea));
    return s !== doc.nombre && !/^(?:camara de diputados del h\.|secretaria general$|secretaria de servicios parlamentarios$|\d+ de \d+$|(?:parrafo|fraccion|inciso|articulo|capitulo|denominacion|apartado)s? (?:reformad|adicionad|derogad)\w* dof)/.test(s);
  }).join('\n').trim();
}

function evidencia(doc, pagina, articulo, texto, incompleto) {
  const url = urlPagina(doc, pagina);
  const pasaje = compactar(limpiar(texto, doc));
  if (!url || pasaje.length < 16) return null;
  return { articulo, fragmento: limites(pasaje, 5600), parcial: incompleto || pasaje.length > 5600,
    jurisdiccion: doc.jurisdiccion, fuente: { titulo: doc.titulo + ' · página ' + pagina, url } };
}

async function porArticulo(db, doc, articulo) {
  // La clave compuesta acota la lectura al documento. Se comprueba el encabezado real,
  // pues la lista de detecciones también contiene sufijos, referencias y ordinales.
  const numero = articulo.split(' ')[0];
  const primeras = await filas(db, 'SELECT pagina,texto FROM paginas WHERE documento=? AND calidad=\'texto\' ' +
    "AND (', ' || articulos_detectados) LIKE ? ORDER BY pagina LIMIT 24", [doc.id, '%, ' + numero + '%']);
  let inicio, seccion;
  for (const row of primeras) {
    seccion = secciones(row.texto).find(s => s.articulo === articulo);
    if (seccion && !/^[ \t]*(?:ART[ÍI]CULOS? TRANSITORIOS? DEL DECRETO|TRANSITORIOS)[ \t]*$/imu.test(row.texto.slice(0, seccion.inicio))) {
      inicio = row;
      break;
    }
  }
  if (!inicio) return [];
  const partes = [{ pagina: inicio.pagina, texto: seccion.texto }];
  let completo = seccion.cerrado;
  if (!completo) {
    const siguientes = await filas(db, 'SELECT pagina,texto,calidad FROM paginas WHERE documento=? AND pagina BETWEEN ? AND ? ORDER BY pagina',
      [doc.id, inicio.pagina + 1, inicio.pagina + 2]);
    for (const row of siguientes) {
      if (row.calidad !== 'texto' || row.pagina !== partes.at(-1).pagina + 1) break;
      const siguiente = secciones(row.texto)[0];
      const resto = limpiar(row.texto.slice(0, siguiente?.inicio), doc);
      if (resto) partes.push({ pagina: row.pagina, texto: resto });
      if (siguiente) { completo = true; break; }
    }
  }
  return partes.map(p => evidencia(doc, p.pagina, articulo, p.texto, !completo)).filter(Boolean);
}

function temaSeccion(s, terms) {
  const texto = norm(compactar(s.texto));
  return terms.reduce((v, term) => v + (texto.includes(norm(term)) ? 1 : 0), 0);
}
async function porTema(db, docs, doc, terms, esJal, articulo) {
  if (!terms.length) return [];
  const match = terms.map(t => '"' + t + '"*').join(' OR ');
  const cond = doc ? ' AND p.documento=?' :
    " AND d.jurisdiccion IN ('MX',?) AND d.familia != 'Ingresos' AND d.titulo NOT LIKE '%resupuesto de %gresos%'";
  const hits = await filas(db, 'SELECT p.documento,p.pagina,p.texto FROM paginas_fts ' +
    'JOIN paginas p ON p.id=paginas_fts.rowid JOIN documentos d ON d.id=p.documento WHERE paginas_fts MATCH ? AND ' +
    aptas + cond + ' ORDER BY paginas_fts.rank LIMIT 12', [match, doc?.id || (esJal ? 'MX-JAL' : 'MX')]);
  const posibilidades = [];
  for (const row of hits) {
    const fuente = docs.find(d => d.id === row.documento);
    if (!fuente || /\b(?:transitorios del decreto|articulos transitorios de decretos de reforma)\b/.test(norm(row.texto))) continue;
    for (const s of secciones(row.texto)) {
      if (articulo && s.articulo !== articulo) continue;
      const puntos = temaSeccion(s, terms);
      if (puntos) posibilidades.push({ doc: fuente, articulo: s.articulo, puntos });
    }
  }
  posibilidades.sort((a,b) => b.puntos - a.puntos);
  const vistos = new Set(), pasajes = [];
  for (const hit of posibilidades) {
    const id = hit.doc.id + '/' + hit.articulo;
    if (vistos.has(id)) continue;
    vistos.add(id);
    // Las reformas anexas pueden repetir el artículo. Solo se usa el texto principal y
    // se vuelve a cotejar la coincidencia temática en ese texto.
    const partes = await porArticulo(db, hit.doc, hit.articulo);
    if (partes.some(p => temaSeccion({ texto: p.fragmento }, terms)) && pasajes.length + partes.length <= 5)
      pasajes.push(...partes);
    if (pasajes.length >= 3 || vistos.size >= 3) break;
  }
  return pasajes;
}

export async function recuperarPaginas(db, input, esJal) {
  if (!db) return [];
  const docs = (await catalogo(db)).filter(d => d.jurisdiccion === 'MX' || esJal && d.jurisdiccion === 'MX-JAL');
  let consulta = input.pregunta;
  const actual = norm(consulta);
  let doc = mencion(consulta, docs);
  let articulo = referencia(consulta);
  const numeroEliptico = q => norm(q).match(/^[¿\s]*y (?:el )?(\d{1,5}(?:\s+(?:bis|ter))?)[?\s.]*$/)?.[1];
  articulo ||= numeroEliptico(consulta);
  const continuacion = q => /^[¿¡\s]*(?:y\s+)?(?:ahora|entonces|en ese caso|eso|explicame(?:lo)?|que significa eso|como (?:se calcula|lo calculo|calculo la parte proporcional)|cuanto me toca|que pasa si|si (?:no |ya |solo |aun |soy |tengo |llevo |trabaj)|cuando (?:se paga|me toca)|el \d+)[\s\S]*$/.test(norm(q));
  const cambiaMateria = /\b(?:divorci\w*|pension\w*|arrend\w*|desaloj\w*|arrest\w*|deten\w*|detuv\w*|despid\w*|denunci\w*|violencia|amparo|contrato|impuestos?|delito|ley|codigo|reglamento|constitucion)\b/.test(actual);
  const pistaActual = claves.find(c => c.re.test(actual));
  const numeroSinTema = articulo && palabras(actual).every(p =>
    ['art','explica','establece','dice','dicho','significa','fraccion','bis','ter','favor','dime'].includes(p));
  if (!doc && !pistaActual && !cambiaMateria && (continuacion(consulta) || numeroSinTema)) {
    // Solo atravesar turnos elípticos. Una pregunta independiente cambia el tema
    // aunque el usuario vuelva a emplear un pronombre o un número de artículo.
    for (const { pregunta } of [...input.historial].reverse()) {
      const previo = mencion(pregunta, docs);
      const temaPrevio = claves.find(c => c.re.test(norm(pregunta)));
      if (previo || temaPrevio) {
        doc = previo;
        articulo ||= referencia(pregunta);
        consulta += ' ' + pregunta;
        break;
      }
      if (!continuacion(pregunta) && !referencia(pregunta)) break;
      articulo ||= referencia(pregunta) || numeroEliptico(pregunta);
    }
  }
  const t = norm(consulta);
  const pista = claves.find(c => c.re.test(t));
  // Una mención expresa a otra ley nunca se sustituye por una asociación temática.
  if (!doc && /\b(?:ley|codigo|constitucion|reglamento)\s+(?:de|del|estatal|federal|local|general|nacional|civil|penal)\b/.test(t)) return [];
  if (!doc && pista && !/\b(?:issste|burocrat\w*|servidor\w* public\w*|sector publico|emplead\w* (?:de gobierno|public\w*))\b/.test(t))
    doc = docs.find(d => d.id === pista.doc);
  if (doc && articulo) return porArticulo(db, doc, articulo);
  let terms = palabras(consulta).filter(w => !['codigo','constitucion','reglamento','ley','numero','podrian','explicar','aplica','dice'].includes(w));
  if (doc) terms = terms.filter(w => !doc.nombre.split(/\s+/).includes(w) && doc.id !== 'mx-' + w);
  if (pista && doc?.id === pista.doc) terms = [pista.term];
  if (articulo && !doc && !terms.length) return [];
  return porTema(db, docs, doc, terms.slice(0, 6), esJal, articulo);
}
