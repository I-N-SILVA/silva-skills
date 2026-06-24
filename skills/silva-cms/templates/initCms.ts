/**
 * TEMPLATE, CMS boot wiring. Resolve the active adapter from CMS_PROVIDER,
 * wrap it (circuit breaker + instrumentation), register behind the `Cms`
 * facade. Call once at server startup.
 *
 * Each vendor's SDK/adapter is LAZY-imported inside its branch so unused
 * vendors stay out of the bundle.
 */
import {
  createCircuitBreaker,
  createInstrumentedAdapter,
  createServiceFacade,
  type LifecycleHooks,
} from '@yourorg/adapter-kit';
import type { BaseCmsAdapter } from './BaseCmsAdapter';

// The single object the rest of the app imports. `Cms.fetchArticleBySlug(...)`.
export const { facade: Cms, setResolver: setCmsAdapter, isConfigured: isCmsConfigured } =
  createServiceFacade<BaseCmsAdapter>('cms');

export interface CmsInitOptions {
  /** Wire your observability here (Datadog/Sentry/Faro). */
  hooks?: LifecycleHooks;
  breaker?: { failureThreshold?: number; cooldownMs?: number };
}

export async function initCms(options: CmsInitOptions = {}): Promise<void> {
  const provider = process.env.CMS_PROVIDER ?? 'mock';
  const raw = await resolveAdapter(provider);

  const breaker = createCircuitBreaker({
    provider,
    failureThreshold: options.breaker?.failureThreshold,
    cooldownMs: options.breaker?.cooldownMs,
    onCircuitChange: (e) =>
      options.hooks?.onError?.({ action: 'cms.circuit', params: e, error: new Error(`circuit ${e.state}`) }),
  });

  // In a real adapter, thread `breaker.execute(() => client.req(...))` inside
  // the client's transport method. Kept separate here so the kit stays generic.
  void breaker;

  await raw.initialize();
  const instrumented = createInstrumentedAdapter(raw, options.hooks);
  setCmsAdapter(() => instrumented);
}

async function resolveAdapter(provider: string): Promise<BaseCmsAdapter> {
  switch (provider) {
    case 'strapi': {
      const { StrapiCmsAdapter } = await import('./strapi/index');
      return new StrapiCmsAdapter({
        baseUrl: requireEnv('STRAPI_BASE_URL'),
        token: requireEnv('STRAPI_API_TOKEN'),
        webhookSecret: requireEnv('STRAPI_WEBHOOK_SECRET'),
      });
    }
    // case 'sanity': { const { SanityCmsAdapter } = await import('./sanity/index'); return new SanityCmsAdapter({...}); }
    // case 'contentful': { ... }
    case 'mock':
    default: {
      const { MockCmsAdapter } = await import('./MockCmsAdapter');
      return new MockCmsAdapter();
    }
  }
}

function requireEnv(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`initCms: missing required env ${key}`);
  return v;
}
