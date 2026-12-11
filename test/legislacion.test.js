import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { recuperarPaginas } from '../src/legislacion.js';
import { preguntas } from '../src/preguntas.js';

function binding(sqlite) {
  return { prepare(sql) {
    const s = sqlite.prepare(sql);
    return { bind(...args) { return { all: async () => ({ results: s.all(...args) }), first: async () => s.get(...args) }; } };
  } };
}
function ejemplo() {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE documentos (id TEXT PRIMARY KEY, jurisdiccion TEXT,titulo TEXT,familia TEXT,estado_catalogo TEXT,url TEXT); " +
    "CREATE TABLE paginas (id INTEGER PRIMARY KEY,documento TEXT,pagina INTEGER,articulos_detectados TEXT,texto TEXT,calidad TEXT, UNIQUE(documento,pagina)); " +
    "CREATE VIRTUAL TABLE paginas_fts USING fts5(texto,content='paginas',content_rowid='id',tokenize='unicode61 remove_diacritics 2');");
  const titulo = 'LEY Federal del Trabajo', pdf = 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf';
  const documentos = [
    ['mx-lft','MX',titulo,'ley','listado_vigente_federal',pdf],
    ['jal-civil','MX-JAL','Código Civil del Estado de Jalisco','Códigos','listado_estatal','https://congresoweb.congresojal.gob.mx/ejemplo.pdf'],
    ['alterno','MX-JAL','Ley Alterna','Leyes','texto_alterno_revisar_vigencia','https://info.jalisco.gob.mx/alterno.pdf'],
    ['anterior','MX-JAL','Ley Anterior','Códigos','version_historica','https://info.jalisco.gob.mx/anterior.pdf'],
    ['extraoficial','MX','Ley Extraoficial','ley','listado_vigente_federal','https://www.diputados.gob.mx.ejemplo.net/no.pdf']
  ];
  for (const d of documentos) db.prepare('INSERT INTO documentos VALUES(?,?,?,?,?,?)').run(...d);
  const textos = [
    ['mx-lft',24,'76, 77','Artículo 76.- Las vacaciones son el tema de este ejemplo.\nArtículo 77.- Siguiente.'],
    ['mx-lft',25,'87','LEY FEDERAL DEL TRABAJO\nArtículo 87.- El aguinaldo es el tema de este ejemplo.\nUna segunda condición continúa en la página siguiente.'],
    ['mx-lft',26,'88','LEY FEDERAL DEL TRABAJO\nSecretaría General\nLa condición de ejemplo tiene una excepción.\nArtículo 88.- Esta oración ya es otro artículo.'],
    ['mx-lft',27,'89','Artículo 89.- El escaneo contiene una cantidad sin cotejar.', 'ocr'],
    ['mx-lft',28,'90','Artículo 90.- Texto sin cotejar en una imagen.', 'pdf_escaneado'],
    ['jal-civil',1,'1º, 2º','Artículo 1º.- La legislación civil del ejemplo.\nArtículo 2º.- Otra regla.'],
    ['alterno',1,'87, 88','Artículo 87.- El aguinaldo de la versión alterna.\nArtículo 88.- Otra regla.'],
    ['anterior',1,'87, 88','Artículo 87.- El aguinaldo de otro tiempo.\nArtículo 88.- Otra regla.'],
    ['extraoficial',1,'87, 88','Artículo 87.- Una fuente suplanta a otra.\nArtículo 88.- Otra regla.']
  ];
  for (const [d,p,a,t,c = 'texto'] of textos)
    db.prepare('INSERT INTO paginas(documento,pagina,articulos_detectados,texto,calidad) VALUES(?,?,?,?,?)').run(d,p,a,t,c);
  db.exec("INSERT INTO paginas_fts(paginas_fts) VALUES('rebuild'); PRAGMA query_only=ON;");
  return binding(db);
}
const consulta = (db, pregunta, jal = false, historial = []) => recuperarPaginas(db, { pregunta,historial }, jal);

test('Recupera artículos y sus continuaciones con citas de la página correspondiente', async () => {
  const db = ejemplo();
  const r = await consulta(db, '¿Qué dice el artículo 87 de la Ley Federal del Trabajo sobre el aguinaldo?');
  assert.deepEqual(r.map(p => p.fuente.url.split('#')[1]), ['page=25','page=26']);
  assert(r.every(p => p.articulo === '87' && p.parcial === false));
  assert(!r.some(p => /Secretaría General|Artículo 88|LEY FEDERAL DEL TRABAJO/.test(p.fragmento)));
  assert.match(r[1].fragmento, /excepción/);
  assert.equal((await consulta(db, 'artículo 76 vacaciones'))[0].articulo, '76');
  assert.equal((await consulta(db, '¿Y el 76?', false, [{pregunta:'Artículo 87 LFT',respuesta:'Consulta la ley.'}]))[0].articulo, '76');
  const inicial = {pregunta:'Artículo 87 LFT',respuesta:'Consulta la ley.'};
  assert.equal((await consulta(db, '¿Y las vacaciones?', false, [inicial]))[0].articulo, '76');
  assert.deepEqual(await consulta(db, '¿Y el divorcio?', false, [inicial]), []);
  assert.deepEqual(await consulta(db, '¿Y ahora?', false, [inicial, {pregunta:'¿Puedo solicitar el divorcio?',respuesta:'Depende.'}]), []);
  assert.equal((await consulta(db, '¿Y ahora?', false, [inicial, {pregunta:'¿Y el 76?',respuesta:'Consulta la ley.'}]))[0].articulo, '76');
  assert((await consulta(db, '¿Tengo aguinaldo?')).some(p => p.articulo === '87'));
});
test('Excluye textos históricos, alternos, escaneos, dominios ajenos y entidades incorrectas', async () => {
  const db = ejemplo();
  for (const q of ['Ley Alterna artículo 87','Ley Anterior artículo 87','Ley Extraoficial artículo 87','artículo 89 LFT','artículo 90 LFT','artículo 87 de la ley estatal de Oaxaca sobre aguinaldo'])
    assert.deepEqual(await consulta(db,q,true), []);
  assert.deepEqual(await consulta(db, 'artículo 1 del Código Civil de Jalisco'), []);
  assert.match((await consulta(db, 'artículo 1 del Código Civil de Jalisco', true))[0].fuente.titulo, /Jalisco · página 1/);
});
test('La respuesta enlaza solo páginas cuyos extractos coinciden y rechaza números y citas inventados', async t => {
  const db = new DatabaseSync(':memory:');
  for (const file of ['datos.sql','fuentes.sql','fuentes-ampliadas.sql'])
    db.exec(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
  const env = { DB:binding(db), LEYES:ejemplo(), CHAT_LIMIT:{limit:async()=>({success:true})}, OPENAI_API_KEY:'prueba', OPENAI_MODEL:'prueba' };
  let texto = 'La condición del ejemplo tiene una excepción.';
  let cita = 'La condición de ejemplo tiene una excepción.';
  let numero = 2;
  t.mock.method(globalThis,'fetch', async (_,init) => {
    const solicitud = JSON.parse(init.body), entrada = JSON.parse(solicitud.input);
    assert.equal(solicitud.store, false);
    assert.equal(solicitud.tool_choice, 'auto');
    assert.equal(entrada.pasajes.length, 2);
    assert(entrada.pasajes.every(p => !p.url && !p.fuente));
    return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:
      'PASAJES ' + JSON.stringify({puntos:[{texto,apoyos:[{numero,cita}]}]})}]}]});
  });
  const req = async () => (await preguntas(new Request('https://example.org/api/preguntas',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pregunta:'¿Qué dice el artículo 87 de la LFT?'})
  }),env)).json();
  const r = await req();
  assert.equal(r.tipo,'orientacion');
  assert.match(r.texto,/excepción.*\[1\]/s);
  assert.deepEqual(r.fuentes,[{titulo:'LEY Federal del Trabajo · página 26',url:'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf#page=26'}]);
  numero=1;
  assert.deepEqual((await req()).fuentes,[]);
  numero=2; texto='La condición tiene un plazo de 35 días.';
  assert.deepEqual((await req()).fuentes,[]);
  texto='La condición del ejemplo tiene una excepción.'; cita='El modelo inventó este supuesto.';
  assert.deepEqual((await req()).fuentes,[]);
  assert.equal(db.prepare('SELECT count(*) AS c FROM chat_cuota').get().c,2);
});

test('Cotejo opcional contra la captura íntegra del NAS en modo de solo lectura', { skip: !process.env.MANA_CORPUS_PRUEBAS }, async () => {
  const carpeta = process.env.MANA_CORPUS_PRUEBAS;
  const db = new DatabaseSync(carpeta + '/busqueda.sqlite', {readOnly:true});
  try {
    // La captura usa dos columnas FTS y guarda la calidad por separado. Las vistas
    // temporales reproducen la proyección desplegada sin modificar la captura.
    db.exec('CREATE TEMP TABLE calidad_captura(doc TEXT, pagina INTEGER, estado TEXT, PRIMARY KEY(doc,pagina))');
    const insertar = db.prepare('INSERT INTO calidad_captura VALUES(?,?,?)');
    const manifiesto = JSON.parse(readFileSync(carpeta + '/escaneos.json','utf8'));
    for (const [doc, filas] of Object.entries(manifiesto))
      for (const fila of filas) insertar.run(doc,fila.pagina,fila.estado);
    db.exec("CREATE TEMP VIEW paginas AS SELECT p.*, coalesce(c.estado,'texto') AS calidad FROM main.paginas p LEFT JOIN calidad_captura c ON c.doc=p.documento AND c.pagina=p.pagina");
    db.exec('PRAGMA query_only=ON');
    const d1 = { prepare(sql) {
      const stmt = db.prepare(sql);
      return { bind(...args) {
        if (sql.includes('paginas_fts MATCH')) args[0] = 'texto : (' + args[0] + ')';
        return { all: async () => ({results:stmt.all(...args)}) };
      } };
    } };
    const casos = [
      ['Artículo 87 de la Ley Federal del Trabajo sobre el aguinaldo', false, '87', [25]],
      ['artículo 76 vacaciones', false, '76', [24]],
      ['Artículo 113 CNPP', false, '113', [32,33]],
      ['Artículo 1 del Código Civil de Jalisco', true, '1', [1]],
      ['Artículo 684-A LFT', false, '684 a', [301]]
    ];
    for (const [pregunta, jal, articulo, paginas] of casos) {
      const rs = await consulta(d1,pregunta,jal);
      assert.deepEqual(rs.map(p => Number(new URL(p.fuente.url).hash.slice(6))),paginas);
      assert(rs.every(p => p.articulo === articulo && !p.fragmento.includes('Secretaría de Servicios Parlamentarios')));
    }
    assert((await consulta(d1,'¿Tengo derecho al aguinaldo?')).some(p => p.articulo === '87' && p.fuente.url.endsWith('#page=25')));
  } finally { db.close(); }
});

test('Si se agota la cuota D1 entrega el artículo completo, sin consumir IA', async t => {
  const proveedor = t.mock.method(globalThis, 'fetch', () => { throw new Error('No debe llamar a OpenAI'); });
  const db = { prepare(sql) { return { bind() { return { async all() {
    if (sql.includes('chat_cuota')) throw new Error("Your account has exceeded D1's free tier daily row write limit.");
    return { results: [] };
  } }; } }; } };
  const env = { DB: db, LEYES: ejemplo(), CHAT_LIMIT: {limit:async()=>({success:true})},
    OPENAI_API_KEY:'simulada', OPENAI_MODEL:'simulado' };
  const request = new Request('https://demo.test/api/preguntas', {method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({pregunta:'¿Qué dice el artículo 87 de la LFT?'})});
  const r=await preguntas(request,env);
  assert.equal(r.status,200);
  const body=await r.json();
  assert.equal(body.tipo,'orientacion');
  assert.deepEqual(body.fuentes.map(f => f.url.split('#')[1]),['page=25','page=26']);
  assert.match(body.texto,/excepción/);
  assert.equal(proveedor.mock.callCount(),0);
});
