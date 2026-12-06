import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

async function withApi(options, run) {
  const running = await startServer(createApp(options));

  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

test('GET /health/live отвечает 200 без обращения к PostgreSQL', async () => {
  let calls = 0;

  const store = createFakeStore();

  for (const name of Object.keys(store)) {
    if (typeof store[name] === 'function') {
      store[name] = async () => {
        calls += 1;
        throw new Error('Обращение к базе запрещено');
      };
    }
  }

  await withApi({ store }, async (origin) => {
    const { response, body } = await request(origin, '/health/live');

    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ok' });
    assert.equal(calls, 0);
  });
});

test('GET /health/ready отвечает 200 и сообщает версию при доступной базе', async () => {
  const store = createFakeStore();
  let pingCalls = 0;

  store.ping = async () => {
    pingCalls += 1;
    return true;
  };

  await withApi({ store, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/ready');

    assert.equal(response.status, 200);

    assert.deepEqual(body, {
      status: 'ready',
      version: '1.0.0',
    });

    assert.equal(pingCalls, 1);
  });
});

test('GET /health/ready отвечает 503 без внутренних деталей при отказе базы', async () => {
  const store = createFakeStore();

  store.ping = async () => {
    throw Object.assign(new Error('database detail'), {
      code: '08006',
    });
  };

  await withApi({ store, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/ready');

    assert.equal(response.status, 503);

    assert.deepEqual(body, {
      status: 'not_ready',
      version: '1.0.0',
    });

    const text = JSON.stringify(body);

    assert.equal(text.includes('database detail'), false);
    assert.equal(text.includes('08006'), false);
  });

  store.ping = async () => false;

  await withApi({ store, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/ready');

    assert.equal(response.status, 503);

    assert.deepEqual(body, {
      status: 'not_ready',
      version: '1.0.0',
    });
  });
});
