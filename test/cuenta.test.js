import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import worker, { CuentaPerfil } from '../src/index.js';

const url = 'https://worker.example/api/cuenta';
const proof = Buffer.alloc(32, 12).toString('base64url');
const otherProof = Buffer.alloc(32, 18).toString('base64url');
function paquete(value) {
  return { iv: Buffer.alloc(12, value).toString('base64url'), contenido: Buffer.alloc(42, value).toString('base64url') };
}

function bindings(t) {
  const accounts = new Map();
  const requests = [];
  return {
    requests, accounts,
    FORM_LIMIT: { limit: async () => ({ success: true }) },
    CUENTAS: {
      idFromName: name => name,
      get(name) {
        if (!accounts.has(name)) {
          const db = new DatabaseSync(':memory:');
          t.after(() => db.close());
          db.exec('CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
          const kv = {
            get(key) {
              const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key);
              return row ? JSON.parse(row.value) : undefined;
            },
            put(key, data) {
              db.prepare('INSERT OR REPLACE INTO kv VALUES (?, ?)').run(key, JSON.stringify(data));
            }
          };
          const storage = {
            kv, transactionSync(callback) {
              db.exec('BEGIN');
              try { const result = callback(); db.exec('COMMIT'); return result; }
              catch (err) { db.exec('ROLLBACK'); throw err; }
            }
          };
          accounts.set(name, { object: new CuentaPerfil({ storage }), kv });
        }
        return { fetch(address, init) {
          requests.push({ address, init });
          return accounts.get(name).object.fetch(new Request(address, init));
        } };
      }
    }
  };
}

function request(env, body, headers = {}, address = url) {
  return worker.fetch(new Request(address, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://mana-bot-mx.pages.dev',
      Authorization: 'Bearer ' + proof, ...headers },
    body: JSON.stringify(body)
  }), env);
}

test('Create, recover on another device and update the ciphertext', async t => {
  const env = bindings(t);
  const initial = { version: 1, paquete: paquete(1) };
  const created = await request(env, { accion: 'crear', paquete: initial.paquete });
  assert.equal(created.status, 200);
  assert.equal(created.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await created.json(), initial);
  const recovery = await request(env, { accion: 'leer' }, { Origin: 'https://worker.example' });
  assert.deepEqual(await recovery.json(), initial);
  const updated = await request(env, { accion: 'guardar', version: 1, paquete: paquete(2) });
  assert.deepEqual(await updated.json(), { version: 2, paquete: paquete(2) });
  assert.equal((await request(env, { accion: 'leer' }, { Authorization: 'Bearer ' + otherProof })).status, 404);
  for (const name of env.accounts.keys()) assert.match(name, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(env.requests), new RegExp(proof));
});

test('Simultaneous creates and saves have a single winner; delete tombstones the account', async t => {
  const env = bindings(t);
  const creates = await Promise.all([1,2].map(n => request(env, { accion: 'crear', paquete: paquete(n) })));
  assert.deepEqual(creates.map(r => r.status).sort(), [200,409]);
  const writes = await Promise.all([3,4].map(n => request(env, { accion: 'guardar', version: 1, paquete: paquete(n) })));
  assert.deepEqual(writes.map(r => r.status).sort(), [200,409]);
  const saved = await writes.find(r => r.ok).json();
  assert.deepEqual(await (await request(env, { accion: 'leer' })).json(), saved);
  assert.equal((await request(env, { accion: 'eliminar', version: 1 })).status, 409);
  assert.deepEqual(await (await request(env, { accion: 'eliminar', version: 2 })).json(), { eliminada: true });
  for (const account of env.accounts.values()) assert.deepEqual(account.kv.get('perfil'), { eliminada: true });
  assert.equal((await request(env, { accion: 'leer' })).status, 404);
  assert.equal((await request(env, { accion: 'guardar', version: 2, paquete: paquete(5) })).status, 404);
  assert.equal((await request(env, { accion: 'crear', paquete: paquete(6) })).status, 409);
});

test('Rejects malformed proofs, unsupported fields, cross-site writes and oversize inputs before storage', async t => {
  const env = bindings(t);
  for (const body of [null, { accion: ['leer'] }, { accion: 'constructor' }, { accion: 'crear' },
    { accion: 'leer', id: 'id' }, { accion: 'guardar', version: 0, paquete: paquete(1) },
    { accion: 'crear', paquete: { ...paquete(1), nombre: 'Ficticia' } },
    { accion: 'crear', paquete: { ...paquete(1), iv: 'mal' } },
    { accion: 'crear', paquete: { ...paquete(1), contenido: 'A'.repeat(17) } }]) {
    assert.equal((await request(env, body)).status, 400);
  }
  const read = { accion: 'leer' };
  assert.equal((await request(env, read, { Authorization: '' })).status, 401);
  assert.equal((await request(env, read, { Authorization: 'Bearer ' + 'B'.repeat(43) })).status, 401);
  assert.equal((await request(env, read, { Origin: 'https://unknown.example' })).status, 403);
  assert.equal((await request(env, read, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await request(env, read, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await request(env, { accion: 'crear', paquete: { iv: paquete(1).iv, contenido: 'A'.repeat(26000) } })).status, 413);
  assert.equal((await worker.fetch(new Request(url), env)).status, 405);
  env.FORM_LIMIT.limit = async () => ({ success: false });
  assert.equal((await request(env, read)).status, 429);
  assert.equal(env.accounts.size, 0);
});
