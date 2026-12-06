import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const DATABASE_URL = 'postgresql://example';

test('readConfig читает API_HOST и отклоняет пробельное значение', () => {
  const config = readConfig({
    DATABASE_URL,
    API_HOST: '0.0.0.0',
  });

  assert.equal(config.host, '0.0.0.0');

  for (const API_HOST of ['', '   ', 'local host', 'a'.repeat(256)]) {
    assert.throws(() => readConfig({ DATABASE_URL, API_HOST }), /API_HOST/);
  }

  const boundaryHost = 'a'.repeat(255);

  assert.equal(readConfig({ DATABASE_URL, API_HOST: boundaryHost }).host, boundaryHost);
});

test('readConfig применяет безопасные значения NODE_ENV, LOG_LEVEL и RELEASE_VERSION', () => {
  const config = readConfig({ DATABASE_URL });

  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.environment, 'development');
  assert.equal(config.logLevel, 'info');
  assert.equal(config.releaseVersion, '0.0.0-local');
  assert.equal(config.enableDebugReset, false);

  const custom = readConfig({
    DATABASE_URL,
    NODE_ENV: 'test',
    LOG_LEVEL: 'warn',
    RELEASE_VERSION: '1.0.0',
  });

  assert.equal(custom.environment, 'test');
  assert.equal(custom.logLevel, 'warn');
  assert.equal(custom.releaseVersion, '1.0.0');
});

test('readConfig отклоняет неизвестные environment, log level и release version', () => {
  for (const NODE_ENV of ['invalid', 'Production', '']) {
    assert.throws(() => readConfig({ DATABASE_URL, NODE_ENV }), /NODE_ENV/);
  }

  for (const LOG_LEVEL of ['trace', 'INFO', '']) {
    assert.throws(() => readConfig({ DATABASE_URL, LOG_LEVEL }), /LOG_LEVEL/);
  }

  for (const RELEASE_VERSION of ['', '1.0.0 beta', '1/2', 'a'.repeat(65)]) {
    assert.throws(() => readConfig({ DATABASE_URL, RELEASE_VERSION }), /RELEASE_VERSION/);
  }
});

test('readConfig запрещает ENABLE_DEBUG_RESET=true в production', () => {
  assert.throws(
    () =>
      readConfig({
        DATABASE_URL,
        NODE_ENV: 'production',
        ENABLE_DEBUG_RESET: 'true',
      }),
    /ENABLE_DEBUG_RESET/,
  );

  const production = readConfig({
    DATABASE_URL,
    NODE_ENV: 'production',
    ENABLE_DEBUG_RESET: 'false',
  });

  assert.equal(production.environment, 'production');
  assert.equal(production.enableDebugReset, false);

  const development = readConfig({
    DATABASE_URL,
    NODE_ENV: 'development',
    ENABLE_DEBUG_RESET: 'true',
  });

  assert.equal(development.enableDebugReset, true);
});
