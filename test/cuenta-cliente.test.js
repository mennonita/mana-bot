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
