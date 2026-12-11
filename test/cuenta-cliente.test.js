import test from 'node:test';
import assert from 'node:assert/strict';
import { crearPerfil } from '../public/cuenta/cliente.js';

function servidor() {
  const registros=new Map(), llamadas=[];
  async function enviar(url, opciones) {
    const {Authorization}=opciones.headers, cuerpo=JSON.parse(opciones.body);
    assert.equal(url,'/api/cuenta');
    assert.equal(opciones.method,'POST');
    assert.equal(opciones.credentials,'omit');
    assert.equal(opciones.mode,'same-origin');
    assert.equal(opciones.redirect,'error');
    assert.equal(opciones.cache,'no-store');
    assert.match(Authorization,/^Bearer [\w-]{43}$/u);
    llamadas.push({url,Authorization,cuerpo});
    const antes=registros.get(Authorization);
    if (cuerpo.accion==='crear') {
      if (antes) return Response.json({}, {status:409});
      registros.set(Authorization,{paquete:cuerpo.paquete,version:1});
    } else if (!antes) return Response.json({}, {status:404});
    else if (cuerpo.accion==='guardar' || cuerpo.accion==='eliminar') {
      if (cuerpo.version!==antes.version) return Response.json({}, {status:409});
      if (cuerpo.accion==='eliminar') {
        registros.delete(Authorization); return Response.json({eliminada:true});
      }
      registros.set(Authorization,{paquete:cuerpo.paquete,version:antes.version+1});
    } else assert.equal(cuerpo.accion,'leer');
    return Response.json(registros.get(Authorization));
  }
  return {enviar,registros,llamadas};
}
function dispositivo(broadcast=true) {
  const guardado=new Map(), pestanas=new Set(), canales=new Set();
  function pestana() {
    const ventana=new EventTarget();
    pestanas.add(ventana);
    function evento(key,newValue) {
      for(const otra of pestanas) if(otra!==ventana)
        otra.dispatchEvent(Object.assign(new Event('storage'),{key,newValue}));
    }
    ventana.localStorage={
      getItem:key=>guardado.get(key)??null,
      setItem(key,value){guardado.set(key,value);evento(key,value);},
      removeItem(key){guardado.delete(key);evento(key,null);}
    };
    if (broadcast) ventana.BroadcastChannel=class extends EventTarget {
      constructor(nombre){super();this.nombre=nombre;canales.add(this);}
      postMessage(data){for(const canal of canales) if(canal!==this && canal.nombre===this.nombre)
        canal.dispatchEvent(Object.assign(new Event('message'),{data}));}
    };
    return ventana;
  }
  return {pestana,guardado};
}

test('Transfiere una llave entre dispositivos y cifra nombre, acentos y ediciones con un IV nuevo',async()=>{
  const api=servidor(), d1=dispositivo(), d2=dispositivo();
  const a=crearPerfil({ventana:d1.pestana(),enviar:api.enviar}), b=crearPerfil({ventana:d2.pestana(),enviar:api.enviar});
  await a.crear('María del Río');
  const llave=a.llave;
  assert.match(llave,/^MANA1-[\w-]{43}$/);
  assert.equal(d1.guardado.size,0);
  assert.equal(a.nombre,'María del Río'); assert(a.activa);
  const primera=api.llamadas[0];
  assert.notEqual(primera.Authorization.slice(7),llave.slice(6));
  assert.deepEqual(Object.keys(primera.cuerpo).sort(),['accion','paquete']);
  const p1=primera.cuerpo.paquete;
  assert.match(p1.iv,/^[\w-]{16}$/); assert.match(p1.contenido,/^[\w-]+$/);
  assert(!JSON.stringify(api.llamadas).includes('María') && !JSON.stringify(api.llamadas).includes(llave.slice(6)));
  assert(!Buffer.from(p1.contenido,'base64url').toString().includes('María'));
  await b.abrir(llave+'\n'); assert.equal(b.nombre,'María del Río');
  await b.guardar('María del Río');
  const p2=api.llamadas.at(-1).cuerpo.paquete;
  assert.notEqual(p1.iv,p2.iv); assert.notEqual(p1.contenido,p2.contenido);
  await b.guardar('Érika Ñúñez'); assert.equal(b.nombre,'Érika Ñúñez');
  await assert.rejects(a.guardar('Nombre viejo'),{status:409});
  await assert.rejects(a.eliminar(),{status:409});
  assert.equal(a.nombre,'María del Río'); assert.equal(a.llave,llave);
  await a.abrir(llave); assert.equal(a.nombre,'Érika Ñúñez');
  assert.equal(d2.guardado.size,0);
});
test('Solo el consentimiento explícito guarda la llave; restaurar y olvidar nunca escriben el nombre',async()=>{
  const api=servidor(), d=dispositivo(), otro=dispositivo();
  const a=crearPerfil({ventana:d.pestana(),enviar:api.enviar});
  assert.equal(await a.restaurar(),false);
  assert.throws(()=>a.recordar(true));
  await a.crear(); assert.equal(a.nombre,''); const llave=a.llave;
  await a.guardar('Á'.repeat(100));
  a.recordar(true);
  assert.deepEqual([...d.guardado.values()],[llave]);
  const b=crearPerfil({ventana:d.pestana(),enviar:api.enviar});
  assert(await b.restaurar()); assert.equal(b.nombre,a.nombre);
  const sin=crearPerfil({ventana:otro.pestana(),enviar:api.enviar});
  assert.equal(await sin.restaurar(),false);
  b.recordar(false); assert.equal(d.guardado.size,0); assert(a.activa && b.activa);
  await assert.rejects(a.guardar('á'.repeat(101))); await assert.rejects(a.guardar('A\nB'));
  assert.equal(a.nombre,'Á'.repeat(100));
});
test('Una llave desconocida solo lee; conserva la sesión anterior y rechaza llaves o perfiles alterados',async()=>{
  const api=servidor(), d=dispositivo();
  const a=crearPerfil({ventana:d.pestana(),enviar:api.enviar});
  await a.crear('Nombre previo'); const llave=a.llave;
  await assert.rejects(a.abrir('MANA1-'+'A'.repeat(43)),{status:404});
  assert.equal(api.llamadas.at(-1).cuerpo.accion,'leer');
  assert.equal(api.registros.size,1); assert.equal(a.llave,llave);
  const cantidad=api.llamadas.length;
  for(const falsa of ['','?key='+llave,'MANA1-'+'A'.repeat(42)+'B'])
    await assert.rejects(a.abrir(falsa));
  assert.equal(api.llamadas.length,cantidad);
  const registro=[...api.registros.values()][0];
  registro.version++;
  await assert.rejects(a.abrir(llave),/verificar/);
  assert(a.activa && a.nombre==='Nombre previo');
  registro.version--;registro.paquete.contenido='A'.repeat(32);
  await assert.rejects(a.abrir(llave),/verificar/);
  assert.equal(a.llave,llave);
});
for(const broadcast of [true,false]) {
  test('Cerrar o eliminar limpia otras pestañas de la misma cuenta mediante '+(broadcast?'BroadcastChannel':'storage'),async()=>{
    const api=servidor(), d=dispositivo(broadcast);
    const wa=d.pestana(),wb=d.pestana(),wc=d.pestana();
    const a=crearPerfil({ventana:wa,enviar:api.enviar}), b=crearPerfil({ventana:wb,enviar:api.enviar}), c=crearPerfil({ventana:wc,enviar:api.enviar});
    let avisos=0;wb.addEventListener('mana-cuenta-cerrada',()=>avisos++);
    await a.crear('Ana'); const llave=a.llave;
    a.recordar(true);await b.restaurar();await c.crear('Cuenta aparte');
    a.cerrar();
    assert(!a.activa && !b.activa && c.activa);assert.equal(b.nombre,''); assert.equal(b.llave,'');
    assert.equal(avisos,1);assert.equal(d.guardado.size,0);
    await a.abrir(llave); await b.abrir(llave);b.recordar(true);
    await b.eliminar();assert(!a.activa && !b.activa && c.activa);
    assert.equal(avisos,2);assert.equal(d.guardado.size,0);
    await assert.rejects(a.abrir(llave),{status:404});
  });
}
test('Cerrar durante una lectura tardía impide que una respuesta reactive la cuenta',async()=>{
  const api=servidor(), d=dispositivo(); let iniciar, completar;
  const iniciada=new Promise(r=>iniciar=r), espera=new Promise(r=>completar=r);
  const a=crearPerfil({ventana:d.pestana(),enviar:api.enviar}); await a.crear('En memoria');
  const b=crearPerfil({ventana:d.pestana(),enviar:async(...args)=>{iniciar();await espera;return api.enviar(...args);}});
  const operacion=b.abrir(a.llave);await iniciada;a.cerrar();completar();
  await assert.rejects(operacion,/cancel/);assert(!b.activa);
});

test('un dispositivo olvida el acceso recordado si la cuenta se eliminó desde otro', async () => {
  const { enviar } = servidor(), equipo = dispositivo();
  const original = crearPerfil({ ventana: equipo.pestana(), enviar });
  await original.crear('Nombre de prueba');
  original.recordar(true);
  const remoto = crearPerfil({ ventana: dispositivo().pestana(), enviar });
  await remoto.abrir(original.llave);
  await remoto.eliminar();
  const nueva = crearPerfil({ ventana: equipo.pestana(), enviar });
  await assert.rejects(nueva.restaurar(), { status: 404 });
  assert.equal(await nueva.restaurar(), false);
  assert.equal(equipo.guardado.size, 0);
});

async function paqueteDePrueba(llave,version,perfil) {
  const bytes = Buffer.from(llave.slice('MANA1-'.length),'base64url');
  const base = await crypto.subtle.importKey('raw',bytes,'HKDF',false,['deriveKey']);
  const clave = await crypto.subtle.deriveKey({
    name:'HKDF',hash:'SHA-256',salt:Buffer.from('mana-bot/cuenta/v1'),info:Buffer.from('perfil-cifrado')
  },base,{name:'AES-GCM',length:256},false,['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt({
    name:'AES-GCM',iv,additionalData:Buffer.from('mana-bot/cuenta/perfil/v1/'+version)
  },clave,Buffer.from(JSON.stringify(perfil)));
  return {iv:Buffer.from(iv).toString('base64url'),contenido:Buffer.from(cifrado).toString('base64url')};
}

test('El perfil v1 con solo nombre admite un trámite explícito y lo recupera y olvida en dos dispositivos',async()=>{
  const api=servidor();
  const a=crearPerfil({ventana:dispositivo().pestana(),enviar:api.enviar});
  const b=crearPerfil({ventana:dispositivo().pestana(),enviar:api.enviar});
  await a.crear();
  const llave=a.llave, acceso=api.llamadas[0].Authorization;
  api.registros.set(acceso,{version:1,paquete:await paqueteDePrueba(llave,1,{nombre:'Nombre anterior'})});
  await b.abrir(llave);
  assert.equal(b.nombre,'Nombre anterior');
  assert.equal(b.tramite,null);
  assert.equal(api.registros.get(acceso).version,1);
  const tramite={oficina:'Oficina de Catastro',folio:'CAT-194/X',fecha:'10 de agosto de 2026'};
  await b.guardarTramite({...tramite,oficina:' '+tramite.oficina+' '});
  assert.deepEqual(b.tramite,tramite);
  const copia=b.tramite;
  copia.folio='otro';
  assert.deepEqual(b.tramite,tramite);
  await assert.rejects(a.guardarTramite(null),{status:409});
  assert.equal(a.tramite,null);
  await a.abrir(llave);
  assert.deepEqual(a.tramite,tramite);
  await a.guardar('Nombre actualizado');
  assert.deepEqual(a.tramite,tramite);
  await assert.rejects(b.guardarTramite({oficina:'Otra'}),{status:409});
  assert.deepEqual(b.tramite,tramite);
  await b.abrir(llave);
  assert.deepEqual(b.tramite,tramite);
  assert.equal(b.nombre,'Nombre actualizado');
  await b.guardarTramite(null);
  assert.equal(b.tramite,null);
  await a.abrir(llave);
  assert.equal(a.tramite,null);
  assert.equal(a.nombre,'Nombre actualizado');
  for (const dato of Object.values(tramite)) assert(!JSON.stringify(api.llamadas).includes(dato));
  for (const llamada of api.llamadas.filter(l=>l.cuerpo.accion==='guardar'))
    assert.deepEqual(Object.keys(llamada.cuerpo).sort(),['accion','paquete','version']);
});

test('El trámite cifra solo los tres campos permitidos dentro de sus límites y omite campos vacíos',async()=>{
  const api=servidor(),a=crearPerfil({ventana:dispositivo().pestana(),enviar:api.enviar});
  await assert.rejects(a.guardarTramite({}),/Abre/);
  await a.crear('Á'.repeat(100));
  const llamadas=api.llamadas.length;
  for (const valor of [undefined,[],false,{nombre:'x'},{contacto:'x'},{relato:'x'},
    {oficina:10},{folio:'x'.repeat(101)},{oficina:'x'.repeat(161)},{fecha:'x'.repeat(65)},{fecha:'dos\nlíneas'}])
    await assert.rejects(a.guardarTramite(valor));
  assert.equal(api.llamadas.length,llamadas);
  await a.guardarTramite({oficina:' Oficina ',fecha:' ',folio:''});
  assert.deepEqual(a.tramite,{oficina:'Oficina'});
  await a.guardarTramite({oficina:'',fecha:' '});
  assert.equal(a.tramite,null);
  const maximo={oficina:'𐐀'.repeat(160),folio:'𐐀'.repeat(100),fecha:'𐐀'.repeat(64)};
  await a.guardar('𐐀'.repeat(100));
  await a.guardarTramite(maximo);
  await a.abrir(a.llave);
  assert.deepEqual(a.tramite,maximo);
  a.cerrar();
  assert.equal(a.tramite,null);
});

test('Antes de aceptar una escritura se verifican el contenido del trámite y el esquema descifrado',async()=>{
  const api=servidor();
  let llave, reemplazo;
  const a=crearPerfil({ventana:dispositivo().pestana(),enviar:async(url,opciones)=>{
    if (!reemplazo) return api.enviar(url,opciones);
    return Response.json({version:2,paquete:await paqueteDePrueba(llave,2,reemplazo)});
  }});
  await a.crear('Nombre');
  llave=a.llave;
  for (const falso of [
    {nombre:'Nombre',tramite:{folio:'otro'}},
    {nombre:'Nombre',tramite:{folio:'pedido',nombre:'otro'}},
    {nombre:'Nombre',tramite:{folio:'pedido'},contacto:'otro'}
  ]) {
    reemplazo=falso;
    await assert.rejects(a.guardarTramite({folio:'pedido'}),/verificar/);
    assert.equal(a.tramite,null);
    assert.equal(a.nombre,'Nombre');
  }
});

test('Guarda una demanda cifrada entre dispositivos y conserva los demás datos del perfil v1',async()=>{
  const api=servidor();
  const a=crearPerfil({ventana:dispositivo().pestana(),enviar:api.enviar});
  const b=crearPerfil({ventana:dispositivo().pestana(),enviar:api.enviar});
  await a.crear();
  const llave=a.llave,acceso=api.llamadas[0].Authorization;
  const tramite={folio:'FICTICIO-3912'},nombre='Alias de ejemplo';
  api.registros.set(acceso,{version:1,paquete:await paqueteDePrueba(llave,1,{nombre,tramite})});
  await a.abrir(llave);
  await b.abrir(llave);
  assert.equal(b.demanda,null);
  const demanda={tipo:'despido',campos:{
    tribunal:'Tribunal de prueba',nombre:'Nombre de ejemplo',domicilioActor:'Calle de Prueba 72',
    patron:'Patrón de ejemplo',domicilioPatron:'Calle Imaginaria 8',actividad:'Actividad sintética',
    puesto:'Puesto ficticio',ingreso:'Fecha de ejemplo',salario:'Importe de prueba',despido:'Fecha de prueba',
    hechos:'Primer párrafo.\nSegundo párrafo.',prestaciones:'Petición de prueba',pruebas:'Prueba de ejemplo',
    conciliacion:'Pendiente de precisar',juicioPrevio:'Sin dato',representacion:'Dato omitido',anexos:'Lista de prueba'
  }};
  const solicitud=structuredClone(demanda);
  const guardando=a.guardarDemanda(solicitud);
  solicitud.campos.nombre='Cambio posterior';
  await guardando;
  assert.deepEqual(a.demanda,demanda);
  a.demanda.campos.patron='Otra empresa';
  assert.deepEqual(a.demanda,demanda);
  assert.deepEqual(a.tramite,tramite);
  await assert.rejects(b.guardarDemanda(null),{status:409});
  assert.equal(b.demanda,null);
  await b.abrir(llave);
  assert.deepEqual(b.demanda,demanda);
  await b.guardar('Otro alias');
  await b.guardarTramite(null);
  assert.deepEqual(b.demanda,demanda);
  await b.guardarTramite(tramite);
  await assert.rejects(a.guardarDemanda(null),{status:409});
  assert.deepEqual(a.demanda,demanda);
  await a.abrir(llave);
  assert.equal(a.nombre,'Otro alias');
  await a.guardarDemanda(null);
  await b.abrir(llave);
  assert.equal(b.demanda,null);
  assert.equal(b.nombre,'Otro alias');
  assert.deepEqual(b.tramite,tramite);
  const llamadas=JSON.stringify(api.llamadas);
  const contenidos=api.llamadas.filter(({cuerpo})=>cuerpo.paquete)
    .map(({cuerpo})=>Buffer.from(cuerpo.paquete.contenido,'base64url').toString('utf8'));
  for(const privado of [demanda.campos.nombre,demanda.campos.domicilioActor,demanda.campos.domicilioPatron,demanda.campos.patron,nombre,tramite.folio])
    assert(![llamadas,...contenidos].some(transmision=>transmision.includes(privado)));
  await b.guardarDemanda(demanda);
  await b.eliminar();
  assert.equal(b.demanda,null);
  assert.equal(api.registros.size,0);
  await assert.rejects(a.abrir(llave),{status:404});
});

test('Rechaza formatos y campos de demanda inválidos antes de transmitirlos',async()=>{
  const api=servidor(),a=crearPerfil({ventana:dispositivo().pestana(),enviar:api.enviar});
  await assert.rejects(a.guardarDemanda(null),/Abre/);
  await a.crear();
  const inicial={tipo:'despido',campos:{puesto:'𐐀'.repeat(450),hechos:'𐐀'.repeat(1400),pruebas:'á'.repeat(1400)}};
  await a.guardarDemanda(inicial);
  const antes=api.llamadas.length;
  for(const invalido of [
    undefined,[],false,{}, {tipo:'otro',campos:{}}, {tipo:'despido',campos:{},extra:1},
    {tipo:'despido',campos:null}, {tipo:'despido',campos:[]}, {tipo:'despido',campos:Object.create({nombre:'Ajeno'})},
    ...[{domicilioActor:10},{edad:'100'},{nombre:'a'.repeat(451)},{hechos:'𐐀'.repeat(1401)},
      {pruebas:'x'.repeat(1401)},{nombre:'x\u0000y'},{nombre:'\ud800'}].map(campos=>({tipo:'despido',campos}))
  ]) await assert.rejects(a.guardarDemanda(invalido));
  assert.deepEqual(a.demanda,inicial);
  assert.equal(api.llamadas.length,antes);
});

test('Los tres datos del perfil comparten el límite de 16 KiB de cifrado en lectura y escritura',async()=>{
  const api=servidor(),a=crearPerfil({ventana:dispositivo().pestana(),enviar:api.enviar});
  await a.crear('N');
  const tramite={folio:'F'};
  await a.guardarTramite(tramite);
  const demanda={tipo:'despido',campos:{hechos:'𐐀'.repeat(1400),pruebas:'𐐀'.repeat(1400),
    patron:'𐐀'.repeat(450),tribunal:'𐐀'.repeat(450),actividad:''}};
  const capacidad=16*1024-16-Buffer.byteLength(JSON.stringify({nombre:'N',tramite,demanda}));
  demanda.campos.actividad='𐐀'.repeat(Math.floor(capacidad/4))+'a'.repeat(capacidad%4);
  await a.guardarDemanda(demanda);
  const {paquete}=api.llamadas.at(-1).cuerpo;
  assert.equal(Buffer.from(paquete.contenido,'base64url').length,16*1024);
  await a.abrir(a.llave);
  assert.deepEqual(a.demanda,demanda);
  const mayor=structuredClone(demanda);
  mayor.campos.actividad+='x';
  const antes=api.llamadas.length;
  await assert.rejects(a.guardarDemanda(mayor),/16 KB/);
  await assert.rejects(a.guardar('NN'),/16 KB/);
  await assert.rejects(a.guardarTramite({folio:'FF'}),/16 KB/);
  assert.equal(api.llamadas.length,antes);
  const acceso=api.llamadas[0].Authorization;
  const {version}=api.registros.get(acceso);
  api.registros.set(acceso,{version,paquete:await paqueteDePrueba(a.llave,version,{nombre:'N',tramite,demanda:mayor})});
  await assert.rejects(a.abrir(a.llave),/verificar/);
  assert.deepEqual(a.demanda,demanda);
  assert.equal(a.nombre,'N');
  assert.deepEqual(a.tramite,tramite);
});
