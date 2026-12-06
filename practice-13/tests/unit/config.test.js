import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

test('readConfig читает полную корректную конфигурацию', () => {
  const config = readConfig({
    API_PORT: '5513',
    DATABASE_URL: 'postgresql://user:password@127.0.0.1:5432/test',
    ENABLE_DEBUG_RESET: 'true',
  });

  assert.deepEqual(config, {
    port: 5513,
    connectionString: 'postgresql://user:password@127.0.0.1:5432/test',
    enableDebugReset: true,
  });
});

test('readConfig использует безопасные значения по умолчанию', () => {
  const config = readConfig({ DATABASE_URL: 'postgresql://example' });

  assert.equal(config.port, 5505);
  assert.equal(config.enableDebugReset, false);
});

test('readConfig отклоняет отсутствие DATABASE_URL и строку из пробелов', () => {
  for (const env of [{}, { DATABASE_URL: '   ' }]) {
    assert.throws(() => readConfig(env), /Не задан DATABASE_URL/);
  }
});

test('readConfig отклоняет порт вне диапазона и нечисловой порт', () => {
  const DATABASE_URL = 'postgresql://example';

  for (const API_PORT of ['1023', '65536', 'abc', '12.5', '-1']) {
    assert.throws(
      () => readConfig({ DATABASE_URL, API_PORT }),
      /API_PORT должен быть целым числом/,
    );
  }

  for (const API_PORT of ['1024', '65535']) {
    const config = readConfig({ DATABASE_URL, API_PORT });

    assert.equal(config.port, Number(API_PORT));
  }
});

test('readConfig принимает только true или false для ENABLE_DEBUG_RESET', () => {
  const DATABASE_URL = 'postgresql://example';

  for (const value of ['true', 'false']) {
    const config = readConfig({
      DATABASE_URL,
      ENABLE_DEBUG_RESET: value,
    });

    assert.equal(config.enableDebugReset, value === 'true');
  }

  for (const value of ['yes', '1', 'TRUE', '']) {
    assert.throws(
      () => readConfig({ DATABASE_URL, ENABLE_DEBUG_RESET: value }),
      /ENABLE_DEBUG_RESET должен быть true или false/,
    );
  }
});

test('Вариант 1: readConfig отклоняет ведущие нули и пробелы в API_PORT', () => {
  const DATABASE_URL = 'postgresql://example';

  for (const API_PORT of ['01', '05505', ' 5505', '5505 ', ' 5505 ']) {
    assert.throws(
      () => readConfig({ DATABASE_URL, API_PORT }),
      /API_PORT должен быть целым числом/,
      API_PORT,
    );
  }

  assert.equal(readConfig({ DATABASE_URL, API_PORT: '5505' }).port, 5505);
});
