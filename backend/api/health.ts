import type { HealthResponse } from '../src/contract.js';
import { handler } from '../src/http.js';

export const GET = handler('health', async (_req, { db, recognizer }): Promise<HealthResponse> => {
  const [info] = await db.call<{ total: number; demo: number }>('catalogue_info').catch(() => []);
  return { status: info ? 'ok' : 'degraded', is_demo: recognizer.isDemo, catalogue: info ?? null };
});
