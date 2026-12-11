import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAccionesTramite } from '../public/cuenta/tramite.js';

test('una cuenta recuerda solo los datos aprobados de un trámite, que se retoma por separado', async () => {
  const cuenta={activa:true,llave:'prueba',tramite:null,async guardarTramite(d){this.tramite=d}};
  const acciones=crearAccionesTramite({perfil:()=>cuenta,recuperar:async d=>d});
  acciones.verBorrador({oficina:'Oficina A',folio:'A-1',fecha:'4 de junio',nombre:'Test',peticion:'Privada'});
  const aviso=await acciones.responder('Guardar este trámite');
  assert.equal(cuenta.tramite,null);
  assert.doesNotMatch(aviso.texto,/Test|Privada/);
  await acciones.responder(aviso.opciones[0]);
  acciones.limpiar();
  assert.deepEqual(await acciones.responder('Retomar mi trámite guardado'),{oficina:'Oficina A',folio:'A-1',fecha:'4 de junio'});
  const fin=await acciones.responder('Olvidar mi trámite guardado');
  await acciones.responder(fin.opciones[0]);
  assert.equal(cuenta.tramite,null);
});
