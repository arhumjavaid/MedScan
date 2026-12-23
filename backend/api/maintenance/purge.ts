import { timingSafeEqual } from 'node:crypto';
import { ApiError } from '../../src/errors.js';
import { handler } from '../../src/http.js';
import { purgeExpired } from '../../src/services/prescription.service.js';

export const GET = handler('purge', async (req, deps) => {
  const expected = Buffer.from(`Bearer ${deps.config.CRON_SECRET ?? ''}`);
  const given = Buffer.from(req.headers.get('authorization') ?? '');
  if (!deps.config.CRON_SECRET || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw new ApiError('unauthorized', 'Not allowed.');
  }
  let purged = 0;
  for (let n = 1; n > 0; purged += n) n = await purgeExpired(deps);
  return { purged };
});
