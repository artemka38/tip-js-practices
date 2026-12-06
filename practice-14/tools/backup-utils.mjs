import { resolve } from 'node:path';

export function validateFilename(filename) {
  if (typeof filename !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}\.dump$/.test(filename)) {
    throw new Error('Укажите корректное имя файла с расширением .dump.');
  }

  return resolve('backups', filename);
}

export function getDatabaseEnv(env, database) {
  let url;

  try {
    url = new URL(env.DATABASE_URL);
  } catch {
    throw new Error('Некорректный DATABASE_URL.');
  }

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error('Разрешена только локальная учебная база.');
  }

  const source = decodeURIComponent(url.pathname.slice(1));

  if (!['tip_tasks', 'tip_tasks_test', 'tip_tasks_restore'].includes(source)) {
    throw new Error('Недопустимое имя исходной базы.');
  }

  const target = database ?? source;

  if (!['tip_tasks', 'tip_tasks_test', 'tip_tasks_restore'].includes(target)) {
    throw new Error('Недопустимое имя базы.');
  }

  const cleanEnv = Object.fromEntries(
    Object.entries(env).filter(([key]) => !/^PG/i.test(key) && key !== 'DATABASE_URL'),
  );

  return {
    ...cleanEnv,
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: target,
  };
}

export function validateRestoreArgs(args) {
  if (args.length !== 3 || args[1] !== 'tip_tasks_restore' || args[2] !== '--confirm') {
    throw new Error('Использование: npm run restore -- имя.dump tip_tasks_restore --confirm');
  }

  return {
    file: validateFilename(args[0]),
    database: args[1],
  };
}
