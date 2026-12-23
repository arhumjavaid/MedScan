import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { MAX_IMAGE_BYTES } from '../../src/config.js';
import type { CreateUploadResponse } from '../../src/contract.js';
import { handler, hit, rateLimit, readJson } from '../../src/http.js';

const body = z.object({
  content_type: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  size_bytes: z.number().int().positive().max(MAX_IMAGE_BYTES),
});

export const POST = handler('create-upload', async (req, deps): Promise<CreateUploadResponse> => {
  await readJson(req, body);
  await rateLimit(req, deps, 'scan', 3600, deps.config.SCANS_PER_IP_PER_HOUR);
  await hit(deps, 'scan:all', 86400, deps.config.SCANS_PER_DAY_TOTAL, 'MediScan has reached its scan limit for today. Try again tomorrow.');
  // The random id is the only handle to this scan, so it doubles as the capability to analyse it.
  const scan_id = randomUUID();
  const path = `incoming/${scan_id}`;
  const [upload_url] = await Promise.all([
    deps.storage.createUploadUrl(path),
    deps.db.call('create_scan', { p_id: scan_id, p_path: path }),
  ]);
  return { scan_id, upload_url };
});
