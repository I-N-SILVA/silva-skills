/**
 * Structured logger with PII redaction. Replaces raw `console.*` (which a
 * lint rule should ban platform-wide). Emits JSON lines so log aggregators
 * (Datadog/Loki) parse them; redacts sensitive keys before they ever hit a
 * transport.
 *
 * Generalized from @plyaz/logger. Swap the `transport` for pino/winston in
 * production; the redaction + structured shape are the reusable part.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogRecord {
  level: LogLevel;
  message: string;
  scope: string;
  time: string;
  correlationId?: string;
  [key: string]: unknown;
}

export type LogTransport = (record: LogRecord) => void;

const DEFAULT_REDACT_KEYS = [
  'password',
  'token',
  'secret',
  'authorization',
  'apiKey',
  'api_key',
  'creditCard',
  'ssn',
];

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface LoggerOptions {
  scope: string;
  minLevel?: LogLevel;
  redactKeys?: string[];
  transport?: LogTransport;
  correlationId?: () => string | undefined;
}

const jsonTransport: LogTransport = (record) => {
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(record));
};

export function redact(value: unknown, keys: string[], seen = new WeakSet<object>()): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((v) => redact(v, keys, seen));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = keys.some((rk) => k.toLowerCase() === rk.toLowerCase())
      ? '[REDACTED]'
      : redact(v, keys, seen);
  }
  return out;
}

export class PackageLogger {
  private readonly scope: string;
  private readonly minLevel: LogLevel;
  private readonly redactKeys: string[];
  private readonly transport: LogTransport;
  private readonly correlationId?: () => string | undefined;

  constructor(options: LoggerOptions) {
    this.scope = options.scope;
    this.minLevel = options.minLevel ?? 'info';
    this.redactKeys = options.redactKeys ?? DEFAULT_REDACT_KEYS;
    this.transport = options.transport ?? jsonTransport;
    this.correlationId = options.correlationId;
  }

  private emit(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
    if (LEVEL_ORDER[level] < LEVEL_ORDER[this.minLevel]) return;
    const safeMeta = meta ? (redact(meta, this.redactKeys) as Record<string, unknown>) : {};
    this.transport({
      level,
      message,
      scope: this.scope,
      time: new Date().toISOString(),
      correlationId: this.correlationId?.(),
      ...safeMeta,
    });
  }

  debug(message: string, meta?: Record<string, unknown>): void {
    this.emit('debug', message, meta);
  }
  info(message: string, meta?: Record<string, unknown>): void {
    this.emit('info', message, meta);
  }
  warn(message: string, meta?: Record<string, unknown>): void {
    this.emit('warn', message, meta);
  }
  error(message: string, meta?: Record<string, unknown>): void {
    this.emit('error', message, meta);
  }
}
