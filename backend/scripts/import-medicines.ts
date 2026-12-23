// Imports a verified medicine list from CSV. Dry run unless --commit is passed.
//   npm run import:medicines -- list.csv --source "DRAP register export" --verified 2026-12-01 --commit
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { parseCsv } from '../src/csv.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { source: { type: 'string' }, verified: { type: 'string' }, commit: { type: 'boolean', default: false } },
});
const file = positionals[0];
if (!file || !values.source || !values.verified || Number.isNaN(Date.parse(values.verified))) {
  console.error('Usage: npm run import:medicines -- <file.csv> --source "<where it came from>" --verified <YYYY-MM-DD> [--commit]');
  process.exit(1);
}

const blank = z.string().optional().transform((v) => v?.trim() || null);
const row = z.object({
  brand_name: z.string().trim().min(1), generic_name: blank, strength: blank, dosage_form: blank, manufacturer: blank,
  registration_number: blank, alternative_names: z.string().optional().transform((v) => (v ?? '').split(';').map((s) => s.trim()).filter(Boolean)),
});
const parsed = parseCsv(readFileSync(file, 'utf8')).map((r) => row.safeParse(r));
const bad = parsed.flatMap((p, i) => (p.success ? [] : [i + 2]));
if (bad.length) { console.error(`Rows without a brand_name (first 10): ${bad.slice(0, 10).join(', ')}`); process.exit(1); }

const unique = new Map(parsed.flatMap((p) => p.success
  ? [[JSON.stringify([p.data.brand_name, p.data.strength, p.data.dosage_form, p.data.manufacturer, p.data.registration_number]), p.data] as const] : []));
const records = [...unique.values()].map((r) => ({
  ...r, source: values.source!, last_verified_at: new Date(values.verified!).toISOString(), is_demo: false,
}));
console.log(`${records.length} records ready (${parsed.length - records.length} duplicates skipped).`);
if (!values.commit) { console.log('Dry run. Add --commit to write them.'); process.exit(0); }

const client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
for (let i = 0; i < records.length; i += 500) {
  const { error } = await client.from('medicines').upsert(records.slice(i, i + 500), { onConflict: 'brand_name,strength,dosage_form,manufacturer,registration_number' });
  if (error) { console.error(`Stopped at record ${i}: ${error.message}`); process.exit(1); }
}
console.log('Imported.');
