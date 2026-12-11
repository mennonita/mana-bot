const MINUTO = 60000;
const DIA = 86400000;
const CLAVE = 'contadores';

export async function reservarCuotaChat(namespace) {
  const stub = namespace.get(namespace.idFromName('chat-global'));
  const response = await stub.fetch('https://cuota.internal/reservar', { method: 'POST' });
  if (!response.ok) throw new Error('Cuota no disponible');
  const espera = await response.json();
  if (!Number.isSafeInteger(espera) || espera < 0 || espera > DIA / 1000) throw new Error('Cuota inválida');
  return espera;
}

export class CuotaChat {
  constructor(state, env) {
    this.storage = state.storage;
    state.blockConcurrencyWhile(async () => {
      if (this.storage.kv.get(CLAVE) !== undefined) return;
      const ahora = Date.now();
      const minuto = Math.floor(ahora / MINUTO);
      const dia = Math.floor(ahora / DIA);
      // En D1 el día UTC se guardaba como un número negativo.
      const claveDia = -dia - 1;
      const { results } = await env.DB.prepare('SELECT minuto,total FROM chat_cuota WHERE minuto IN (?,?)')
        .bind(minuto, claveDia).all();
      const totales = new Map();
      for (const fila of results) {
        if (!Number.isSafeInteger(fila.total) || fila.total < 0) throw new Error('Cuota histórica inválida');
        totales.set(fila.minuto, fila.total);
      }
      this.storage.kv.put(CLAVE, { dia, minuto, diario: totales.get(claveDia) ?? 0, porMinuto: totales.get(minuto) ?? 0 });
    });
  }

  fetch() {
    const espera = this.storage.transactionSync(() => {
      const ahora = Date.now();
      const minuto = Math.floor(ahora / MINUTO);
      const dia = Math.floor(ahora / DIA);
      const previo = this.storage.kv.get(CLAVE);
      if (minuto < previo.minuto) throw new Error('Reloj fuera de secuencia');
      const diario = previo.dia === dia ? previo.diario : 0;
      const porMinuto = previo.minuto === minuto ? previo.porMinuto : 0;
      if (diario >= 1500) return Math.ceil((DIA - ahora % DIA) / 1000);
      if (porMinuto >= 200) return Math.ceil((MINUTO - ahora % MINUTO) / 1000);
      this.storage.kv.put(CLAVE, { dia, minuto, diario: diario + 1, porMinuto: porMinuto + 1 });
      return 0;
    });
    return Response.json(espera);
  }
}
