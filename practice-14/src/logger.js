import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const SENSITIVE_FIELDS = new Set(['password', 'authorization', 'cookie', 'connectionstring']);

function redact(value) {
  if (Array.isArray(value)) {
    return value.map(redact);
  }

  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        SENSITIVE_FIELDS.has(key.toLowerCase()) ? '[REDACTED]' : redact(item),
      ]),
    );
  }

  return value;
}

export function createLogger({
  level = 'info',
  output = (line) => process.stdout.write(line),
  clock = () => new Date(),
} = {}) {
  function write(messageLevel, event, fields = {}) {
    if (LEVELS[messageLevel] < LEVELS[level]) {
      return;
    }

    const record = {
      ...redact(fields),
      timestamp: clock().toISOString(),
      level: messageLevel,
      event,
    };

    output(`${JSON.stringify(record)}\n`);
  }

  return {
    debug: (event, fields) => write('debug', event, fields),
    info: (event, fields) => write('info', event, fields),
    warn: (event, fields) => write('warn', event, fields),
    error: (event, fields) => write('error', event, fields),
  };
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
} = {}) {
  return (req, res, next) => {
    const requestId = createRequestId();
    const startedAt = clock();

    req.requestId = requestId;

    res.setHeader('X-Request-Id', requestId);

    res.once('finish', () => {
      logger.info('http_request', {
        requestId,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        durationMs: clock() - startedAt,
      });
    });

    next();
  };
}
