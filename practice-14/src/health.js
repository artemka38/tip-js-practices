import { Router } from 'express';

export function createHealthRouter({ store, releaseVersion = '0.0.0-local' }) {
  const router = Router();

  router.get('/live', (req, res) => {
    res.status(200).json({
      status: 'ok',
    });
  });

  router.get('/ready', async (req, res) => {
    try {
      if (await store.ping()) {
        return res.status(200).json({
          status: 'ready',
          version: releaseVersion,
        });
      }
    } catch {
      return res.status(503).json({
        status: 'not_ready',
        version: releaseVersion,
      });
    }

    return res.status(503).json({
      status: 'not_ready',
      version: releaseVersion,
    });
  });

  return router;
}
