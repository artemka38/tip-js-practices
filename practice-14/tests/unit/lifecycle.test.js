import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

function setup() {
  const calls = [];
  const logs = [];

  const server = {
    close(callback) {
      calls.push('server.close');
      callback();
    },
  };

  const pool = {
    async end() {
      calls.push('pool.end');
    },
  };

  const logger = {
    info(event, fields) {
      logs.push({
        level: 'info',
        event,
        ...fields,
      });
    },

    error(event, fields) {
      logs.push({
        level: 'error',
        event,
        ...fields,
      });
    },
  };

  return {
    server,
    pool,
    logger,
    calls,
    logs,
  };
}

test('shutdown прекращает приём запросов, закрывает pool и пишет итоговый лог', async () => {
  const { server, pool, logger, calls, logs } = setup();

  const shutdown = createShutdown({
    server,
    pool,
    logger,
  });

  await shutdown('SIGINT');

  assert.deepEqual(calls, ['server.close', 'pool.end']);

  assert.deepEqual(logs, [
    {
      level: 'info',
      event: 'shutdown_started',
      signal: 'SIGINT',
    },
    {
      level: 'info',
      event: 'shutdown_completed',
      signal: 'SIGINT',
    },
  ]);
});

test('повторный shutdown возвращает тот же promise и не закрывает ресурсы дважды', async () => {
  const { server, pool, logger, calls } = setup();

  const shutdown = createShutdown({
    server,
    pool,
    logger,
  });

  const first = shutdown('SIGINT');
  const second = shutdown('SIGTERM');

  assert.strictEqual(first, second);

  await first;

  assert.deepEqual(calls, ['server.close', 'pool.end']);

  assert.strictEqual(shutdown('SIGINT'), first);
});

test('shutdown завершается ошибкой после ограниченного таймаута', async () => {
  const { server, pool, logger, calls, logs } = setup();

  server.close = () => {
    calls.push('server.close');
  };

  const shutdown = createShutdown({
    server,
    pool,
    logger,
    timeoutMs: 20,
  });

  await assert.rejects(shutdown('SIGTERM'), /timeout/i);

  assert.deepEqual(calls, ['server.close']);

  assert.ok(logs.some((record) => record.level === 'error' && record.event === 'shutdown_failed'));

  assert.equal(
    logs.some((record) => record.event === 'shutdown_completed'),
    false,
  );
});
