import { spawnSync } from 'node:child_process';
import { mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs';
import { validateFilename, getDatabaseEnv } from './backup-utils.mjs';

let file;
let descriptor;
let created = false;

try {
  const args = process.argv.slice(2);

  if (args.length !== 1) {
    throw new Error('Использование: npm run backup -- имя.dump');
  }

  file = validateFilename(args[0]);

  const env = getDatabaseEnv(process.env);

  mkdirSync('backups', { recursive: true });

  descriptor = openSync(file, 'wx', 0o600);
  created = true;

  const result = spawnSync('pg_dump', ['--format=custom', '--no-password'], {
    env,
    shell: false,
    stdio: ['ignore', descriptor, 'ignore'],
  });

  closeSync(descriptor);
  descriptor = undefined;

  if (result.error || result.status !== 0) {
    throw new Error('Ошибка pg_dump. Проверьте подключение и PATH.');
  }

  console.log('Резервная копия успешно создана.');
  console.log(`Файл: ${args[0]}`);
} catch {
  if (descriptor !== undefined) {
    closeSync(descriptor);
  }

  if (created) {
    unlinkSync(file);
  }

  console.error(
    'Backup отклонён или завершился ошибкой. Проверьте аргументы, имя файла, PATH и подключение.',
  );

  process.exitCode = 1;
}
