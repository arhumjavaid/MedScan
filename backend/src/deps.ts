import { createClient } from '@supabase/supabase-js';
import { loadConfig, type Config } from './config.js';
import { ApiError } from './errors.js';
import type { Db } from './repositories/db.js';
import { createRecognizer } from './services/recognition/index.js';
import type { Recognizer } from './services/recognition/types.js';
import { supabaseStorage, type TempStorage } from './services/storage.service.js';

export interface Deps { config: Config; db: Db; storage: TempStorage; recognizer: Recognizer }

let cached: Deps | undefined;

/** The local dev server and tests swap in an embedded database and in-memory storage. */
export const setDeps = (deps: Deps) => { cached = deps; };

export function getDeps(): Deps {
  if (cached) return cached;
  const config = loadConfig();
  if (!config.SUPABASE_URL || !config.SUPABASE_SECRET_KEY) {
    throw new ApiError('not_configured', 'The scanning service is not set up yet.', 'SUPABASE_URL or SUPABASE_SECRET_KEY missing');
  }
  const client = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const db: Db = {
    async call(fn, args = {}) {
      const { data, error } = await client.rpc(fn, args);
      if (error) throw new Error(`db ${fn}: ${error.code}`);
      return data ?? [];
    },
  };
  return (cached = { config, db, storage: supabaseStorage(client), recognizer: createRecognizer(config) });
}
