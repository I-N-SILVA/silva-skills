/**
 * WORKED EXAMPLE, integrate a "weather" service with two swappable
 * vendors, the full kit applied. Shows the exact shape to copy for any
 * external service (CMS, payments, email, search, AI, …).
 *
 * Run conceptually: pick the vendor with WEATHER_PROVIDER=openmeteo|mock.
 */
import {
  adapterNotImplemented,
  createCircuitBreaker,
  createInstrumentedAdapter,
  createServiceFacade,
  resolveVersion,
  selectMapper,
  type CircuitBreaker,
  type LifecycleHooks,
} from '../src/index.js';

// ── 1. Types live in ONE place (your @types package in a real project) ──
export interface Forecast {
  tempC: number;
  summary: string;
  fetchedAt: string;
}
export interface WeatherContext {
  correlationId?: string;
  locale?: string;
}
export interface WeatherCapabilities {
  hourly: boolean;
  historical: boolean;
}
const WEATHER_VERSIONS = ['v1'] as const;

// ── 2. The contract, domain-shaped, NOT vendor-shaped ──────────────────
export abstract class BaseWeatherAdapter {
  abstract readonly name: string;
  abstract readonly capabilities: WeatherCapabilities;

  abstract getForecast(
    ctx: WeatherContext,
    lat: number,
    lon: number,
    options?: { version?: string },
  ): Promise<Forecast>;

  /** Optional surface, vendors opt in by overriding. Default throws. */
  async getHistorical(_ctx: WeatherContext, _lat: number, _lon: number): Promise<Forecast[]> {
    throw adapterNotImplemented(this.name, 'getHistorical');
  }
}

// ── 3a. A real vendor adapter (client + versioned mappers, split) ───────
// Vendor returns its own messy shape; mappers normalize to `Forecast`.
const openMeteoMappers = {
  v1: (raw: { temperature: number; text: string }): Forecast => ({
    tempC: raw.temperature,
    summary: raw.text,
    fetchedAt: new Date().toISOString(),
  }),
};

export class OpenMeteoAdapter extends BaseWeatherAdapter {
  readonly name = 'openmeteo';
  readonly capabilities: WeatherCapabilities = { hourly: true, historical: false };

  async getForecast(
    _ctx: WeatherContext,
    _lat: number,
    _lon: number,
    options?: { version?: string },
  ): Promise<Forecast> {
    const version = resolveVersion({
      requested: options?.version,
      defaultVersion: 'v1',
      allowed: WEATHER_VERSIONS,
      actionName: 'getForecast',
    });
    // Pretend this came from the vendor SDK / HTTP client:
    const raw = { temperature: 21, text: 'Clear' };
    const map = selectMapper<typeof openMeteoMappers, Forecast>(
      openMeteoMappers,
      version,
      'getForecast',
    );
    return map(raw);
  }
}

// ── 3b. The mock adapter, ships WITH the package, used by all tests ────
export class MockWeatherAdapter extends BaseWeatherAdapter {
  readonly name = 'mock';
  readonly capabilities: WeatherCapabilities = { hourly: false, historical: true };

  async getForecast(): Promise<Forecast> {
    return { tempC: 0, summary: 'mock', fetchedAt: '1970-01-01T00:00:00.000Z' };
  }
  override async getHistorical(): Promise<Forecast[]> {
    return [{ tempC: 0, summary: 'mock-historical', fetchedAt: '1970-01-01T00:00:00.000Z' }];
  }
}

// ── 4. The facade apps touch ────────────────────────────────────────────
export const { facade: Weather, setResolver: setWeatherAdapter } =
  createServiceFacade<BaseWeatherAdapter>('weather');

// ── 5. Boot wiring: resolve vendor → breaker → instrument → register ────
export function initWeather(hooks: LifecycleHooks = {}): void {
  const provider = process.env.WEATHER_PROVIDER ?? 'mock';
  const raw: BaseWeatherAdapter =
    provider === 'openmeteo' ? new OpenMeteoAdapter() : new MockWeatherAdapter();

  const breaker: CircuitBreaker = createCircuitBreaker({
    provider,
    onCircuitChange: (e) => hooks.onError?.({ action: 'circuit', params: e, error: new Error(e.state) }),
  });

  // Wrap transport-bound methods in the breaker by composing at the client
  // layer in a real adapter. Here we just instrument for brevity:
  void breaker;
  const instrumented = createInstrumentedAdapter(raw, hooks);
  setWeatherAdapter(() => instrumented);
}

// ── 6. Call site, no vendor import anywhere in app code ────────────────
export async function showWeather(): Promise<Forecast> {
  return Weather.getForecast({ locale: 'en' }, 51.5, -0.12);
}
