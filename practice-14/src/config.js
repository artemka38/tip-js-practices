function parsePort(raw) {
  if (!/^[1-9]\d*$/.test(raw)) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }

  const port = Number(raw);

  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }

  return port;
}

function parseBoolean(raw, name) {
  if (raw === undefined) {
    return false;
  }

  if (raw === 'true') {
    return true;
  }

  if (raw === 'false') {
    return false;
  }

  throw new Error(`${name} должен быть true или false.`);
}

function parseHost(raw) {
  if (typeof raw !== 'string' || !raw || /\s/.test(raw) || raw.length > 255) {
    throw new Error('API_HOST должен быть непустой строкой без пробелов до 255 символов.');
  }

  return raw;
}

function parseEnvironment(raw) {
  if (!['development', 'test', 'production'].includes(raw)) {
    throw new Error('NODE_ENV должен быть development, test или production.');
  }

  return raw;
}

function parseLogLevel(raw) {
  if (!['debug', 'info', 'warn', 'error'].includes(raw)) {
    throw new Error('LOG_LEVEL должен быть debug, info, warn или error.');
  }

  return raw;
}

function parseReleaseVersion(raw) {
  if (typeof raw !== 'string' || !/^[a-zA-Z0-9._-]{1,64}$/.test(raw)) {
    throw new Error('RELEASE_VERSION имеет недопустимый формат.');
  }

  return raw;
}

export function readConfig(env = process.env) {
  const connectionString = env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error('Не задан DATABASE_URL. Создайте .env по образцу .env.example.');
  }

  const host = parseHost(env.API_HOST ?? '127.0.0.1');
  const port = parsePort(env.API_PORT ?? '5505');
  const environment = parseEnvironment(env.NODE_ENV ?? 'development');
  const logLevel = parseLogLevel(env.LOG_LEVEL ?? 'info');
  const releaseVersion = parseReleaseVersion(env.RELEASE_VERSION ?? '0.0.0-local');
  const enableDebugReset = parseBoolean(env.ENABLE_DEBUG_RESET, 'ENABLE_DEBUG_RESET');

  if (environment === 'production' && enableDebugReset) {
    throw new Error('ENABLE_DEBUG_RESET запрещён в production.');
  }

  return {
    host,
    port,
    connectionString,
    enableDebugReset,
    environment,
    logLevel,
    releaseVersion,
  };
}
