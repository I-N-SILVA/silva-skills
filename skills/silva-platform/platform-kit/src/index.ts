/**
 * @yourorg/platform-kit, the runnable core of a thin-app + core-SDK
 * platform. Foundation modules (errors, config, logger) + the SDK spine
 * (ServiceRegistry, BaseDomainService, Core facade).
 *
 * In a real monorepo these become separate workspace packages
 * (@yourorg/errors, @yourorg/config, @yourorg/logger, @yourorg/core).
 * See ../skeleton for the multi-package layout. Kept together here so the
 * whole thing is one runnable, tested artifact.
 */
export {
  BaseError,
  ValidationError,
  CorePackageError,
  ConfigError,
  NotFoundError,
  PLATFORM_ERROR_CODES,
} from './errors.js';
export type { BaseErrorOptions, PlatformErrorCode, SerializedError } from './errors.js';

export { getEnv, requireEnv, getBoolEnv, getNumEnv, hasEnv, isProduction } from './config.js';

export { PackageLogger, redact } from './logger.js';
export type { LogLevel, LogRecord, LogTransport, LoggerOptions } from './logger.js';

export { ServiceRegistry } from './ServiceRegistry.js';

export { BaseDomainService, InMemoryRepository } from './BaseDomainService.js';
export type { Identifiable, Repository } from './BaseDomainService.js';

export { Core } from './Core.js';
export type { CacheService, CoreConfig, ServiceDescriptor } from './Core.js';
