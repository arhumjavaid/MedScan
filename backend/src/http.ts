import { createHmac } from 'node:crypto';
import type { z } from 'zod';
import type { ApiErrorBody } from './contract.js';
import { getDeps, type Deps } from './deps.js';
import { ApiError } from './errors.js';

/** Logs carry a route, a code and a duration. Never request bodies, results or images. */
export function log(event: string, fields: Record<string, string | number | boolean> = {}) {
  console.log(JSON.stringify({ event, ...fields }));
}

export function handler(route: string, fn: (req: Request, deps: Deps) => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    const started = Date.now();
    const headers = { 'cache-control': 'no-store' };
    try {
      const body = await fn(req, getDeps());
      log('request', { route, ok: true, ms: Date.now() - started });
      return Response.json(body, { headers });
    } catch (e) {
      const err = e instanceof ApiError ? e
        : new ApiError('internal', 'Something went wrong on our side. Try again.', e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 200) : 'unknown');
      log('request', { route, ok: false, code: err.code, detail: err.logDetail ?? '', ms: Date.now() - started });
      const body: ApiErrorBody = { error: { code: err.code, message: err.message } };
      return Response.json(body, { status: err.status, headers });
    }
  };
}

export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await req.json().catch(() => undefined));
  if (!parsed.success) throw new ApiError('invalid_request', 'The request was not valid.');
  return parsed.data;
}

export async function rateLimit(req: Request, deps: Deps, name: string, windowSeconds: number, max: number) {
  // Vercel overwrites these headers, so callers cannot spoof them. The address is hashed before storage.
  const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const hash = createHmac('sha256', deps.config.SUPABASE_SECRET_KEY ?? 'local').update(ip).digest('base64url').slice(0, 22);
  await hit(deps, `${name}:${hash}`, windowSeconds, max, 'Too many requests from this device. Wait a while, then try again.');
}

export async function hit(deps: Deps, bucket: string, windowSeconds: number, max: number, message: string) {
  const [row] = await deps.db.call<{ allowed: boolean }>('hit_rate_limit', {
    p_bucket: bucket, p_window_seconds: windowSeconds, p_max: max,
  });
  if (!row?.allowed) throw new ApiError('rate_limited', message);
}
