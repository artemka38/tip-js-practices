import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createPostgresStore } from './store.js';
import { createLogger } from './logger.js';
import { createShutdown } from './lifecycle.js';

let pool;
let logger = createLogger();

try {
  const config = readConfig();

  logger = createLogger({
    level: config.logLevel,
  });

  pool = createPool(config.connectionString);

  const store = createPostgresStore(pool);

  await store.ping();

  const app = createApp({
    store,
    enableDebugReset: config.enableDebugReset,
    releaseVersion: config.releaseVersion,
    logger,
  });

  const server = app.listen(config.port, config.host, () => {
    logger.info('server_started', {
      host: config.host,
      port: config.port,
      environment: config.environment,
      version: config.releaseVersion,
    });
  });

  const shutdown = createShutdown({
    server,
    pool,
    logger,
    timeoutMs: 10000,
  });

  server.on('error', () => {
    logger.error('server_error');

    process.exitCode = 1;

    shutdown('SERVER_ERROR').catch(() => {
      process.exitCode = 1;
    });
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      shutdown(signal)
        .then(() => {
          process.exitCode = 0;
        })
        .catch(() => {
          process.exitCode = 1;
        });
    });
  }
} catch {
  logger.error('startup_failed');

  if (pool) {
    await pool.end().catch(() => {});
  }

  process.exitCode = 1;
}
