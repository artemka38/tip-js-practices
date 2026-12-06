import assert from 'node:assert/strict';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import { createLogger, requestLogger } from '../../src/logger.js';

const timestamp = '2026-12-01T12:00:00.000Z';

function setupLogger(level = 'info') {
  const lines = [];

  const logger = createLogger({
    level,
    output: (line) => lines.push(line),
    clock: () => new Date(timestamp),
  });

  return { logger, lines };
}

test('logger пишет одну JSON-запись с обязательными полями', () => {
  const { logger, lines } = setupLogger();

  logger.info('server_started', {
    port: 5505,
  });

  assert.equal(lines.length, 1);
  assert.ok(lines[0].endsWith('\n'));

  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp,
    level: 'info',
    event: 'server_started',
    port: 5505,
  });
});

test('logger отбрасывает события ниже настроенного уровня', () => {
  const { logger, lines } = setupLogger('warn');

  logger.debug('debug_message');
  logger.info('info_message');
  logger.warn('warning_message');
  logger.error('error_message');

  assert.equal(lines.length, 2);

  const records = lines.map((line) => JSON.parse(line));

  assert.deepEqual(
    records.map((record) => record.level),
    ['warn', 'error'],
  );

  assert.deepEqual(
    records.map((record) => record.event),
    ['warning_message', 'error_message'],
  );
});

test('logger скрывает password, authorization, cookie и connectionString', () => {
  const { logger, lines } = setupLogger();

  logger.info('security_check', {
    password: 'secret-password',
    Authorization: 'secret-token',
    nested: {
      COOKIE: 'secret-cookie',
      connectionString: 'secret-database-url',
    },
    users: [
      {
        name: 'Test',
        Password: 'another-secret',
      },
    ],
  });

  const record = JSON.parse(lines[0]);

  assert.equal(record.password, '[REDACTED]');
  assert.equal(record.Authorization, '[REDACTED]');
  assert.equal(record.nested.COOKIE, '[REDACTED]');
  assert.equal(record.nested.connectionString, '[REDACTED]');
  assert.equal(record.users[0].Password, '[REDACTED]');
  assert.equal(record.users[0].name, 'Test');

  for (const secret of [
    'secret-password',
    'secret-token',
    'secret-cookie',
    'secret-database-url',
    'another-secret',
  ]) {
    assert.equal(lines[0].includes(secret), false);
  }
});

test('requestLogger возвращает X-Request-Id и фиксирует метод, путь, статус и durationMs', () => {
  const { logger, lines } = setupLogger();

  const times = [100, 104.2];

  const middleware = requestLogger({
    logger,
    createRequestId: () => 'request-123',
    clock: () => times.shift(),
  });

  const req = {
    method: 'GET',
    originalUrl: '/api/tasks?q=secret-search',
  };

  const res = new EventEmitter();
  const headers = {};

  res.statusCode = 200;

  res.setHeader = (name, value) => {
    headers[name] = value;
  };

  let nextCalls = 0;

  middleware(req, res, () => {
    nextCalls += 1;
  });

  assert.equal(nextCalls, 1);
  assert.equal(req.requestId, 'request-123');
  assert.equal(headers['X-Request-Id'], 'request-123');

  assert.equal(lines.length, 0);

  res.emit('finish');

  assert.equal(lines.length, 1);

  const record = JSON.parse(lines[0]);

  assert.equal(record.timestamp, timestamp);
  assert.equal(record.level, 'info');
  assert.equal(record.event, 'http_request');
  assert.equal(record.requestId, 'request-123');
  assert.equal(record.method, 'GET');
  assert.equal(record.path, '/api/tasks');
  assert.equal(record.status, 200);
  assert.ok(Math.abs(record.durationMs - 4.2) < 0.000001);

  assert.equal(lines[0].includes('secret-search'), false);
});
