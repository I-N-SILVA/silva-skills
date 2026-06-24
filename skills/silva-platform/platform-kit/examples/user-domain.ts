/**
 * WORKED EXAMPLE, a complete domain feature the platform way.
 *
 * 1. Type lives in one place (your @types package).
 * 2. Service extends BaseDomainService → inherits CRUD + hooks.
 * 3. Business rules go in lifecycle hooks, never in the app.
 * 4. Registered with Core at boot under a key.
 * 5. Apps resolve it via Core.get(key), never `new UserService()`.
 *
 * This is exactly the shape a generator (`generate feature user`) would emit.
 */
import {
  BaseDomainService,
  Core,
  InMemoryRepository,
  ValidationError,
  PLATFORM_ERROR_CODES,
  type Repository,
} from '../src/index.js';

// 1. Type (→ @yourorg/types/user in a real project)
export interface User {
  id: string;
  email: string;
  displayName: string;
}

export const USER_SERVICE_KEY = 'users';

// 2 + 3. Service: built-in CRUD + domain rules in hooks
export class UserService extends BaseDomainService<User> {
  protected readonly repository: Repository<User>;
  protected readonly eventPrefix = 'user';
  private readonly emitted: string[] = [];

  constructor(repository: Repository<User> = new InMemoryRepository<User>()) {
    super();
    this.repository = repository;
  }

  protected override async beforeCreate(input: User): Promise<User> {
    if (!input.email.includes('@')) {
      throw new ValidationError('Invalid email', PLATFORM_ERROR_CODES.VALIDATION_FAILED, {
        userMessage: 'Please enter a valid email address.',
        context: { email: input.email },
      });
    }
    return { ...input, email: input.email.toLowerCase().trim() };
  }

  protected override emit(event: string, _payload: unknown): void {
    this.emitted.push(event); // a real impl publishes to the event bus / SSE
  }

  /** Test hook, inspect emitted events. */
  emittedEvents(): readonly string[] {
    return this.emitted;
  }
}

// 4. Boot wiring (in your app's bootstrap)
export function bootstrap(): void {
  Core.initialize({
    services: [{ key: USER_SERVICE_KEY, factory: () => new UserService() }],
    logger: { scope: 'example', minLevel: 'warn' },
  });
}

// 5. Call site (in a controller / hook), resolve, never construct
export async function createUserFlow(email: string): Promise<User> {
  const users = Core.get<UserService>(USER_SERVICE_KEY);
  return users.create({ id: crypto.randomUUID(), email, displayName: email.split('@')[0] ?? 'user' });
}
