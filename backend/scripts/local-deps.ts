// Embedded Postgres plus in-memory storage, running the real migrations. Used by dev and tests.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { loadConfig } from '../src/config.js';
import type { Deps } from '../src/deps.js';
import { createRecognizer } from '../src/services/recognition/index.js';

const sql = (p: string) => readFileSync(new URL(`../supabase/${p}`, import.meta.url), 'utf8');

export async function localDeps(uploadBase: string, env: Record<string, string | undefined> = process.env) {
  const pg = await PGlite.create({ extensions: { pg_trgm } });
  await pg.exec('create role anon; create role authenticated; create role service_role;');
  await pg.exec(sql('migrations/20261222000001_core.sql'));
  await pg.exec(sql('migrations/20261223000001_medicine_identity.sql'));
  await pg.exec(sql('migrations/20261223000002_missing_medicines.sql'));
  await pg.exec(sql('migrations/20261223000003_search_link.sql'));
  await pg.exec(sql('seed/demo_medicines.sql'));

  const files = new Map<string, Uint8Array>();
  const config = loadConfig({ RECOGNITION_PROVIDER: 'mock', ...Object.fromEntries(Object.entries(env).filter(([, v]) => v)) });
  const deps: Deps = {
    config,
    db: {
      async call<T>(fn: string, args: Record<string, unknown> = {}) {
        const keys = Object.keys(args);
        const res = await pg.query<T>(`select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})`, Object.values(args));
        return res.rows;
      },
    },
    storage: {
      createUploadUrl: async (path) => `${uploadBase}/local-upload/${path}`,
      read: async (path) => files.get(path) ?? null,
      remove: async (paths) => paths.forEach((p) => files.delete(p)),
    },
    recognizer: createRecognizer(config),
  };
  return { deps, files, pg };
}
