export function createShutdown({ server, pool, logger, timeoutMs = 10000 } = {}) {
  let shutdownPromise;

  return function shutdown(signal) {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    let timer;

    const timeout = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error('Shutdown timeout'));
      }, timeoutMs);
    });

    const closeResources = async () => {
      logger.info('shutdown_started', { signal });

      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      await pool.end();
    };

    shutdownPromise = Promise.race([closeResources(), timeout])
      .then(() => {
        logger.info('shutdown_completed', { signal });
      })
      .catch((error) => {
        logger.error('shutdown_failed', { signal });
        throw error;
      })
      .finally(() => {
        clearTimeout(timer);
      });

    return shutdownPromise;
  };
}
