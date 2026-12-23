// Converts a DRAP register CSV into the file import-medicines.ts reads. Writes nothing to the database.
//   npm run convert:drap -- register.csv
// Likely veterinary products go to a separate file for review.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseCsv } from '../src/csv.js';
import { convertDrap, type DrapProduct } from '../src/drap.js';

const file = process.argv[2];
if (!file) { console.error('Usage: npm run convert:drap -- <register.csv>'); process.exit(1); }
const COLUMNS = ['brand_name', 'generic_name', 'strength', 'dosage_form', 'manufacturer', 'registration_number', 'alternative_names'] as const;
const write = (name: string, rows: DrapProduct[]) => {
  const csv = [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => `"${r[c].replaceAll('"', '""')}"`).join(','))].join('\n') + '\n';
  writeFileSync(`data/${name}`, csv);
  console.log(`data/${name}: ${rows.length}`);
};

const rows = parseCsv(readFileSync(file, 'utf8'));
const products = convertDrap(rows);
console.log(`${rows.length} rows, ${products.length} products`);
mkdirSync('data', { recursive: true });
write('medicines.csv', products.filter((p) => !p.likely_veterinary));
write('likely-veterinary.csv', products.filter((p) => p.likely_veterinary));
