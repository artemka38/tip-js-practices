import { spawnSync } from 'node:child_process';
import { lstatSync } from 'node:fs';
import { validateRestoreArgs, getDatabaseEnv } from './backup-utils.mjs';

try {
  const args = process.argv.slice(2);

  const { file, database } = validateRestoreArgs(args);

  if (!lstatSync(file).isFile()) {
    throw new Error('Файл резервной копии не найден.');
  }

  const env = getDatabaseEnv(process.env, database);

  const result = spawnSync(
    'pg_restore',
    [
      '--dbname=tip_tasks_restore',
      '--single-transaction',
      '--exit-on-error',
      '--no-owner',
      '--no-privileges',
      '--no-password',
      file,
    ],
    {
      env,
      shell: false,
      stdio: 'ignore',
    },
  );

  if (result.error || result.status !== 0) {
    throw new Error('Ошибка восстановления.');
  }

  console.log('Восстановление успешно завершено.');
  console.log(`База данных: ${database}`);
} catch {
  console.error(
    'Restore отклонён или завершился ошибкой. Проверьте аргументы, файл, PATH и состояние учебной базы.',
  );

  process.exitCode = 1;
}
