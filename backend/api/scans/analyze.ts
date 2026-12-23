import { z } from 'zod';
import type { ScanResult } from '../../src/contract.js';
import { handler, readJson } from '../../src/http.js';
import { analyzeScan } from '../../src/services/prescription.service.js';

export const POST = handler('analyze', async (req, deps): Promise<ScanResult> => {
  const { scan_id } = await readJson(req, z.object({ scan_id: z.uuid() }));
  return analyzeScan(scan_id, deps);
});
