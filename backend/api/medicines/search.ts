import { z } from 'zod';
import type { MedicineSearchResponse } from '../../src/contract.js';
import { ApiError } from '../../src/errors.js';
import { handler, rateLimit } from '../../src/http.js';

export const GET = handler('medicine-search', async (req, deps): Promise<MedicineSearchResponse> => {
  const q = z.string().trim().min(2).max(80).safeParse(new URL(req.url).searchParams.get('q'));
  if (!q.success) throw new ApiError('invalid_request', 'Type at least two letters to search.');
  await rateLimit(req, deps, 'search', 60, 60);
  return { medicines: await deps.db.call('search_medicines', { p_query: q.data, p_limit: 20 }) };
});
