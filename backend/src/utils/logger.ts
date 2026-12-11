type LogLevel = 'info' | 'warn' | 'error' | 'debug';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'cookie',
  'authorization',
  'secret',
]);

function redact(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redact);

  const output: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key) || SENSITIVE_KEYS.has(key.toLowerCase())) {
      output[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      output[key] = redact(val);
    } else {
      output[key] = val;
    }
  }
  return output;
}

function writeLog(level: LogLevel, meta: Record<string, unknown> | string, message?: string): void {
  const timestamp = new Date().toISOString();
  const payload =
    typeof meta === 'string'
      ? { timestamp, level, message: meta }
      : { timestamp, level, message: message ?? '', ...(redact(meta) as Record<string, unknown>) };

  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else if (process.env.NODE_ENV !== 'test') {
    console.log(line);
  }
}

export const logger = {
  info: (meta: Record<string, unknown> | string, msg?: string) => writeLog('info', meta, msg),
  warn: (meta: Record<string, unknown> | string, msg?: string) => writeLog('warn', meta, msg),
  error: (meta: Record<string, unknown> | string, msg?: string) => writeLog('error', meta, msg),
  debug: (meta: Record<string, unknown> | string, msg?: string) => writeLog('debug', meta, msg),
};
