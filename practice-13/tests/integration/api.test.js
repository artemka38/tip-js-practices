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

function json(value, method = 'POST') {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

test('health подтверждает БД и не раскрывает Express', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const { response, body } = await request(origin, '/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { data: { status: 'ok', database: 'connected' } });
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

test('GET списка применяет четыре фильтра', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks?completed=false&priority=high&categoryId=2&q=%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D1%8C',
    );

    assert.equal(answer.response.status, 200);
    assert.deepEqual(
      answer.body.data.map((task) => task.id),
      [4],
    );
    assert.equal(answer.body.meta.total, 1);
  });
});

test('GET по id различает неверный, отсутствующий и существующий id', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal((await request(origin, '/api/tasks/0')).response.status, 400);
    assert.equal((await request(origin, '/api/tasks/999')).response.status, 404);

    const found = await request(origin, '/api/tasks/4');

    assert.equal(found.response.status, 200);
    assert.equal(found.body.data.title, 'Подготовить модель задач');
  });
});

test('POST → PATCH → DELETE сохраняет контракт', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const created = await request(
      origin,
      '/api/tasks',
      json({ title: '  Проверить тесты  ', priority: 'high', categoryId: 2 }),
    );

    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.title, 'Проверить тесты');
    assert.equal(created.response.headers.get('location'), `/api/tasks/${created.body.data.id}`);

    const updated = await request(
      origin,
      `/api/tasks/${created.body.data.id}`,
      json({ completed: true }, 'PATCH'),
    );

    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.completed, true);
    assert.equal(updated.body.data.title, 'Проверить тесты');

    const deleted = await request(origin, `/api/tasks/${created.body.data.id}`, {
      method: 'DELETE',
    });

    assert.equal(deleted.response.status, 204);
    assert.equal(deleted.body, null);
  });
});

test('debug reset доступен только при явном включении', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal(
      (await request(origin, '/api/debug/reset', { method: 'POST' })).response.status,
      404,
    );
  });

  await withApi({ store: createFakeStore(), enableDebugReset: true }, async (origin) => {
    const answer = await request(origin, '/api/debug/reset', { method: 'POST' });

    assert.equal(answer.response.status, 200);
    assert.deepEqual(answer.body, { data: { reset: true, total: 3 } });
  });
});

test('POST отклоняет неверный media type, пустой и сломанный JSON', async () => {
  const store = createFakeStore();
  const before = await store.listTasks();

  await withApi({ store }, async (origin) => {
    const wrongType = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'Обычный текст',
    });

    assert.equal(wrongType.response.status, 415);
    assert.equal(wrongType.body.error.code, 'UNSUPPORTED_MEDIA_TYPE');

    const emptyBody = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });

    assert.equal(emptyBody.response.status, 400);
    assert.equal(emptyBody.body.error.code, 'INVALID_JSON');

    const brokenJson = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"title":',
    });

    assert.equal(brokenJson.response.status, 400);
    assert.equal(brokenJson.body.error.code, 'INVALID_JSON');

    assert.deepEqual(await store.listTasks(), before);
  });
});

test('валидация отклоняет неизвестное поле и несуществующую категорию без изменения данных', async () => {
  const store = createFakeStore();
  const before = await store.listTasks();

  await withApi({ store }, async (origin) => {
    const invalidPost = await request(
      origin,
      '/api/tasks',
      json({
        title: 'Новая задача',
        priority: 'high',
        categoryId: 2,
        unknown: true,
      }),
    );

    assert.equal(invalidPost.response.status, 400);
    assert.equal(invalidPost.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Object.hasOwn(invalidPost.body.error.details, 'unknown'));

    const invalidPatch = await request(
      origin,
      '/api/tasks/4',
      json(
        {
          title: 'Изменённое название',
          categoryId: 999,
        },
        'PATCH',
      ),
    );

    assert.equal(invalidPatch.response.status, 400);
    assert.equal(invalidPatch.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Object.hasOwn(invalidPatch.body.error.details, 'categoryId'));

    const actual = await request(origin, '/api/tasks');

    assert.equal(actual.response.status, 200);
    assert.deepEqual(actual.body.data, before);
    assert.equal(actual.body.meta.total, before.length);
  });
});

test('405 содержит Allow, а OPTIONS возвращает CORS-заголовки', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const wrongMethod = await request(origin, '/api/tasks/4', {
      method: 'PUT',
    });

    assert.equal(wrongMethod.response.status, 405);
    assert.equal(wrongMethod.body.error.code, 'METHOD_NOT_ALLOWED');
    assert.equal(wrongMethod.response.headers.get('allow'), 'GET, HEAD, PATCH, DELETE, OPTIONS');

    const options = await request(origin, '/api/tasks/4', {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'Content-Type',
      },
    });

    assert.equal(options.response.status, 204);
    assert.equal(options.body, null);
    assert.equal(options.response.headers.get('access-control-allow-origin'), '*');

    assert.match(options.response.headers.get('access-control-allow-methods') ?? '', /PATCH/i);

    assert.match(
      options.response.headers.get('access-control-allow-headers') ?? '',
      /Content-Type/i,
    );
  });
});

test('SQLSTATE внешнего ключа и соединения переводятся в безопасные ошибки API', async () => {
  const store = createFakeStore();

  store.createTask = async () => {
    throw Object.assign(new Error('database detail'), {
      code: '23503',
    });
  };

  await withApi({ store }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks',
      json({
        title: 'Проверка ошибки БД',
        priority: 'high',
        categoryId: 2,
      }),
    );

    assert.equal(answer.response.status, 400);
    assert.equal(answer.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Object.hasOwn(answer.body.error.details, 'categoryId'));

    const text = JSON.stringify(answer.body);

    assert.equal(text.includes('database detail'), false);
    assert.equal(text.includes('23503'), false);
  });

  const unavailableStore = createFakeStore();

  unavailableStore.ping = async () => {
    throw Object.assign(new Error('database detail'), {
      code: '08006',
    });
  };

  await withApi({ store: unavailableStore }, async (origin) => {
    const answer = await request(origin, '/api/health');

    assert.equal(answer.response.status, 503);
    assert.equal(answer.body.error.code, 'DATABASE_UNAVAILABLE');

    const text = JSON.stringify(answer.body);

    assert.equal(text.includes('database detail'), false);
    assert.equal(text.includes('08006'), false);
  });
});

test('гонка удаления между requireTask и PATCH возвращает 404', async () => {
  const store = createFakeStore();
  const originalUpdate = store.updateTask;
  let updateCalls = 0;

  store.updateTask = async (id, changes) => {
    updateCalls += 1;

    assert.equal(await store.deleteTask(id), true);

    return originalUpdate(id, changes);
  };

  await withApi({ store }, async (origin) => {
    const answer = await request(origin, '/api/tasks/4', json({ completed: true }, 'PATCH'));

    assert.equal(answer.response.status, 404);
    assert.equal(answer.body.error.code, 'TASK_NOT_FOUND');
    assert.equal(answer.body.error.details.id, 4);

    assert.equal(updateCalls, 1);
    assert.equal(await store.getTask(4), null);
  });
});
