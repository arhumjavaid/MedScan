import { z } from 'zod';
import type { ScanStage, ScanStatusResponse } from '../../src/contract.js';
import { ApiError } from '../../src/errors.js';
import { handler } from '../../src/http.js';

export const GET = handler('status', async (req, { db }): Promise<ScanStatusResponse> => {
  const id = z.uuid().safeParse(new URL(req.url).searchParams.get('scan_id'));
  if (!id.success) throw new ApiError('invalid_request', 'The request was not valid.');
  const [row] = await db.call<{ stage: ScanStage }>('get_scan_stage', { p_id: id.data });
  if (!row) throw new ApiError('not_found', 'This scan no longer exists.');
  return row;
});
