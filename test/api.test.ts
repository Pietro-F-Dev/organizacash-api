import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Firestore } from 'firebase-admin/firestore';
import { createApp } from '../src/app.js';

type Doc = Record<string, unknown>;

/** In-memory stand-in for the few Firestore calls the API makes. */
function fakeFirestore() {
  const docs = new Map<string, Doc>();
  let next = 0;
  const collection = (path: string) => ({
    doc: (id: string) => document(`${path}/${id}`, id),
    orderBy() { return this; },
    limit() { return this; },
    async add(data: Doc) {
      const id = `doc${++next}`;
      docs.set(`${path}/${id}`, { ...data });
      return { id };
    },
    async get() {
      const own = [...docs].filter(([key]) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes('/'));
      return { docs: own.map(([key, data]) => ({ id: key.slice(path.length + 1), data: () => data })) };
    },
  });
  const document = (path: string, id: string) => ({
    id,
    collection: (name: string) => collection(`${path}/${name}`),
    async set(data: Doc) { docs.set(path, { ...data }); },
    async update(data: Doc) {
      const current = docs.get(path);
      if (!current) throw Object.assign(new Error('NOT_FOUND'), { code: 5 });
      docs.set(path, { ...current, ...data });
    },
    async delete() { docs.delete(path); },
  });
  return { docs, db: { collection } as unknown as Firestore };
}

const samples: Record<string, Doc> = {
  transactions: { date: '2026-12-01', description: 'Projeto', categoryId: 'rec', amount: 100, accountId: '' },
  accounts: { name: 'Banco' },
  categories: { name: 'Receitas', color: '#7C9CFF', type: 'in' },
  goals: { name: 'Reserva', target: 1000, current: 0, deadline: 'Dez 2026', icon: '◆' },
  budgets: { categoryId: 'sof', limit: 500, spent: 0 },
  investments: { ticker: 'ABC', name: 'Fundo', qty: 1.5, price: 10, alloc: 0, ytd: -2, transactionId: 'doc1', type: 'FII' },
};

describe('API', () => {
  let store: ReturnType<typeof fakeFirestore>;
  let server: ReturnType<ReturnType<typeof createApp>['listen']>;
  let base: string;

  async function call(method: string, path: string, options: { user?: string; body?: unknown; ip?: string } = {}) {
    const { user = 'ana', body, ip = '203.0.113.1' } = options;
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': ip,
        ...(user && { Authorization: `Bearer ok-${user}` }),
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  beforeEach(async () => {
    process.env.NODE_ENV = 'production';
    store = fakeFirestore();
    const app = createApp({
      db: store.db,
      verifyToken: async (token) => {
        if (!token.startsWith('ok-')) throw new Error('bad token');
        return token.slice(3);
      },
    });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(() => {
    server.closeAllConnections();
    server.close();
  });

  for (const [name, sample] of Object.entries(samples)) {
    it(`${name}: exige login, cria, lista e apaga`, async () => {
      assert.equal((await call('GET', `/api/${name}`, { user: '' })).status, 401);
      const created = await call('POST', `/api/${name}`, { body: sample });
      assert.equal(created.status, 201);
      assert.deepEqual((await call('GET', `/api/${name}`)).body, [{ ...sample, id: created.body.id }]);
      assert.equal((await call('DELETE', `/api/${name}/${created.body.id}`)).status, 204);
      assert.deepEqual((await call('GET', `/api/${name}`)).body, []);
    });

    it(`${name}: recusa dados vazios e ignora campos desconhecidos`, async () => {
      assert.equal((await call('POST', `/api/${name}`, { body: {} })).status, 400);
      await call('POST', `/api/${name}`, { body: { ...sample, intruso: true } });
      const [saved] = [...store.docs.values()];
      assert.deepEqual(saved, sample);
    });
  }

  it('um usuário não vê, altera nem apaga dados de outro', async () => {
    const { body } = await call('POST', '/api/transactions', { body: samples.transactions });
    const path = `/api/transactions/${body.id}`;
    assert.deepEqual((await call('GET', '/api/transactions', { user: 'bia' })).body, []);
    assert.equal((await call('PUT', path, { user: 'bia', body: { amount: 1 } })).status, 404);
    await call('DELETE', path, { user: 'bia' });
    assert.equal((await call('GET', '/api/transactions')).body[0].amount, 100);
  });

  it('recusa ids que formam caminhos', async () => {
    for (const id of ['../../ana/transactions/doc1', 'a/b/c', '__x__']) {
      const path = `/api/transactions/${encodeURIComponent(id)}`;
      assert.equal((await call('PUT', path, { body: { amount: 1 } })).status, 400, id);
      assert.equal((await call('DELETE', path)).status, 400, id);
    }
    assert.equal((await call('POST', '/api/categories', { body: { ...samples.categories, id: 'a/b' } })).status, 400);
  });

  it('recusa valores e datas inválidos ao criar e ao editar', async () => {
    const { body } = await call('POST', '/api/transactions', { body: samples.transactions });
    for (const bad of [{ amount: 'abc' }, { amount: 1e300 }, { date: 'ontem' }, { date: '2026-99-99' }, { date: '2026-02-30' }]) {
      const created = await call('POST', '/api/transactions', { body: { ...samples.transactions, ...bad } });
      assert.equal(created.status, 400, JSON.stringify(bad));
      assert.match(created.body.message, /^Dados inválidos: (amount|date) /);
      assert.equal((await call('PUT', `/api/transactions/${body.id}`, { body: bad })).status, 400, JSON.stringify(bad));
    }
  });

  it('o id enviado nos dados não substitui o verdadeiro', async () => {
    const { body } = await call('POST', '/api/goals', { body: samples.goals });
    const edited = await call('PUT', `/api/goals/${body.id}`, { body: { ...samples.goals, id: 'falso', current: 50 } });
    assert.deepEqual(edited.body, { ...samples.goals, current: 50, id: body.id });
    store.docs.set('users/ana/goals/antiga', { ...samples.goals, id: 'falso' });
    const ids = (await call('GET', '/api/goals')).body.map((g: Doc) => g.id);
    assert.deepEqual(ids, [body.id, 'antiga']);
  });

  it('editar um item que não existe responde 404 e não cria nada', async () => {
    assert.equal((await call('PUT', '/api/goals/nada', { body: { current: 1 } })).status, 404);
    assert.equal(store.docs.size, 0);
  });

  it('categorias padrão mantêm o id escolhido pelo app', async () => {
    const created = await call('POST', '/api/categories', { body: { ...samples.categories, id: 'rec' } });
    assert.equal(created.body.id, 'rec');
    assert.ok(store.docs.has('users/ana/categories/rec'));
  });

  it('pedidos malformados recebem 4xx, não 500', async () => {
    assert.equal((await call('POST', '/api/accounts', { body: '{x' })).status, 400);
    assert.equal((await call('POST', '/api/accounts', { body: { name: 'a'.repeat(60_000) } })).status, 413);
    assert.equal((await call('DELETE', '/api/accounts/%E0')).status, 400);
    assert.equal((await call('GET', '/api/nada')).status, 404);
  });

  it('visitantes sem login se esgotam sem bloquear quem entrou', async () => {
    let last = 0;
    for (let i = 0; i < 201; i++) last = (await call('GET', '/api/accounts', { user: '' })).status;
    assert.equal(last, 429);
    assert.equal((await call('GET', '/api/accounts')).status, 200);
    assert.equal((await call('GET', '/health', { user: '' })).status, 200);
    assert.equal((await call('GET', '/api/accounts', { user: '', ip: '203.0.113.2' })).status, 401);
  });

  it('o limite de um usuário não atinge outro, e importar 500 linhas passa', async () => {
    for (let i = 0; i < 500; i++) {
      assert.equal((await call('POST', '/api/transactions', { body: samples.transactions })).status, 201);
    }
    let last = 0;
    for (let i = 0; i < 601; i++) last = (await call('GET', '/api/accounts')).status;
    assert.equal(last, 429);
    assert.equal((await call('GET', '/api/accounts', { user: 'bia' })).status, 200);
  });
});
