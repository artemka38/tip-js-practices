import assert from 'node:assert/strict';
import test from 'node:test';
import { resolve } from 'node:path';

import {
  validateFilename,
  validateRestoreArgs,
  getDatabaseEnv,
} from '../../tools/backup-utils.mjs';

test('Вариант 11: backup и restore проверяют безопасность аргументов', () => {
  assert.equal(validateFilename('tasks.dump'), resolve('backups', 'tasks.dump'));

  for (const filename of ['../tasks.dump', 'tasks.sql', '', 'tasks;command.dump', '--help.dump']) {
    assert.throws(() => validateFilename(filename));
  }

  assert.throws(() => validateRestoreArgs(['tasks.dump', 'tip_tasks', '--confirm']));

  assert.throws(() => validateRestoreArgs(['tasks.dump', 'tip_tasks_test', '--confirm']));

  assert.throws(() => validateRestoreArgs(['tasks.dump', 'tip_tasks_restore']));

  const result = validateRestoreArgs(['tasks.dump', 'tip_tasks_restore', '--confirm']);

  assert.equal(result.database, 'tip_tasks_restore');

  assert.throws(() =>
    getDatabaseEnv({
      DATABASE_URL: 'postgresql://user:password@remote.example:5432/tip_tasks',
    }),
  );

  const env = getDatabaseEnv(
    {
      DATABASE_URL: 'postgresql://user:password@127.0.0.1:5432/tip_tasks',
    },
    'tip_tasks_restore',
  );

  assert.equal(env.PGDATABASE, 'tip_tasks_restore');
  assert.equal(env.PGHOST, '127.0.0.1');
  assert.equal(env.PGUSER, 'user');
});
