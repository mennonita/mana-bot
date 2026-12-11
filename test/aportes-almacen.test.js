import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { crearAportes } from '../public/aportar/conversacion.js';

const folio = 'aec34d0f-df4c-4cb1-acf3-e1c44d47429f';
const campos = {estado:'Jalisco', materia:'Civil', barrera:'Trámite sin respuesta', alternativa:'Solicitar un acuse de recibo'};
const cuota = "D1_ERROR: Your account has exceeded D1's free tier daily row write limit. Upgrade to a paid plan or wait until tomorrow (midnight UTC) to continue.";
function entorno(legado=false) {
  const datos = new Map(), filas = new Set(legado ? [folio] : []);
  const fallas = { d1:null, lectura:false, kv:null, cacheNegativa:false };
  const kv = {
    async get(k) { return fallas.cacheNegativa && k.startsWith('aporte:') ? null : datos.get(k) ?? null; },
    async put(k,v) { if (fallas.kv === 'put:' + k.split(':')[0]) throw Error('KV no disponible'); datos.set(k,v); },
    async delete(k) { if (fallas.kv === 'delete:' + k.split(':')[0]) throw Error('KV no disponible'); datos.delete(k); },
    async list({prefix,limit}) { assert(limit>0 && limit<=25); return {keys:[...datos.keys()].filter(k=>k.startsWith(prefix)).slice(0,limit).map(name=>({name}))}; }
  };
  const db = {
    withSession(modo) { assert.equal(modo,'first-primary'); return this; },
    prepare(sql) {
      return { bind(id) { return {
        async first() { assert.match(sql,/^SELECT 1/); if (fallas.lectura) throw Error('sin lectura'); return filas.has(id)?{existe:1}:null; },
        async run() { assert.match(sql,/^DELETE/); if (fallas.d1) throw fallas.d1; filas.delete(id); return {success:true}; }
      }; } };
    }
  };
  const env = {DB:db, APORTES_KV:kv, FORM_LIMIT:{limit:async()=>({success:true})}};
  const api = (ruta,body,method='POST',extra={}) => worker.fetch(new Request('https://mana.test/api/'+ruta,{
    method,headers:{'content-type':'application/json',...extra},body:JSON.stringify(body)
  }),env);
  return {env,api,datos,filas,fallas};
}
test('El alta usa exclusivamente cuatro categorías en KV, conserva reintentos y retira aunque el edge devuelva una ausencia',async()=>{
  const {api,datos,fallas}=entorno();
  for (let i=0;i<2;i++) assert.equal((await api('aportes',{folio,...campos})).status,201);
  assert.equal(datos.size,1);
  const [k,v]=[...datos][0];
  assert.match(k,/^aporte:[a-f0-9]{64}$/); assert.deepEqual(JSON.parse(v),campos);
  assert.equal((await api('aportes',{folio,...campos,materia:'Penal'})).status,201);
  assert.equal(datos.get(k),v);
  fallas.cacheNegativa=true;
  assert.equal((await api('retirar',{folio})).status,200);
  assert.equal((await api('aportes',{folio},'DELETE')).status,200);
  assert(!datos.has(k)); assert(!JSON.stringify([...datos]).includes(folio));
  assert.equal((await api('aportes',{folio,...campos})).status,409);
});
test('El folio heredado se registra para retiro solo por cuota de escritura; el cron elimina primero la fila y después el marcador',async()=>{
  const {api,env,datos,filas,fallas}=entorno(true);
  assert.equal((await api('aportes',{folio,...campos})).status,201);
  assert.equal(datos.size,0);
  fallas.d1=new Error('operación fallida',{cause:new Error(cuota)});
  for (let i=0;i<2;i++) {
    const r=await api('retirar',{folio}); assert.equal(r.status,202); assert.equal((await r.json()).pendiente,true);
  }
  const p=[...datos.keys()].find(k=>k.startsWith('retiro-d1:')); assert.equal(datos.get(p),folio);
  await worker.scheduled({},env); assert(filas.has(folio) && datos.has(p));
  fallas.d1=null; fallas.kv='delete:retiro-d1';
  await assert.rejects(worker.scheduled({},env)); assert(!filas.has(folio)); assert(datos.has(p));
  fallas.kv=null; await worker.scheduled({},env); assert(!datos.has(p));
  assert.equal((await api('retirar',{folio})).status,200);
  assert(!JSON.stringify([...datos]).includes(folio));
});
test('Errores de red, códigos genéricos y fallas de KV nunca se anuncian como retiro confirmado o pendiente',async()=>{
  const {api,datos,fallas,filas}=entorno(true);
  fallas.d1=new Error('D1_ERROR: 7500');
  assert.equal((await api('retirar',{folio})).status,503);
  assert(![...datos.keys()].some(k=>k.startsWith('retiro-d1:')));
  fallas.d1=new Error(cuota); fallas.kv='put:retiro-d1';
  assert.equal((await api('retirar',{folio})).status,503); assert(filas.has(folio));
  fallas.kv='delete:aporte'; assert.equal((await api('retirar',{folio})).status,503);
  fallas.kv=null; fallas.lectura=true;
  assert.equal((await api('retirar',{folio})).status,503);
});
test('No almacena texto libre ni acepta otro origen y respeta el límite antes de tocar KV',async()=>{
  const {api,env,datos}=entorno();
  assert.equal((await api('aportes',{folio,...campos,relato:'texto'})).status,400);
  assert.equal((await api('aportes',{folio,...campos,materia:'fuera del catálogo'})).status,400);
  assert.equal((await api('retirar',{folio},'POST',{origin:'https://otro.test'})).status,403);
  env.FORM_LIMIT.limit=async()=>({success:false});
  assert.equal((await api('aportes',{folio,...campos})).status,429);
  assert.equal(datos.size,0);
});
test('Una confirmación 202 conserva el folio para consultar después con la misma autorización',async()=>{
  const recibidos=[];
  const a=crearAportes({fetchImpl:async(_,opts)=>{
    recibidos.push(JSON.parse(opts.body));
    return Response.json({ok:true,pendiente:recibidos.length===1},{status:recibidos.length===1?202:200});
  }});
  await a.responder('Quiero retirar mi aportación con folio '+folio);
  const pendiente=await a.responder('Sí, retirar mi aporte');
  assert.match(pendiente.texto,/pendiente/); assert.doesNotMatch(pendiente.texto,/quedó retirada/);
  const final=await a.responder('Reintentar'); assert.match(final.texto,/quedó retirada/);
  assert.deepEqual(recibidos,[{folio},{folio}]);
});
