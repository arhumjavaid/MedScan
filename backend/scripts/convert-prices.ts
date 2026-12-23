// Converts DRAP price index rows into the file import-medicines.ts reads, leaving out products already in data/medicines.csv.
//   npm run convert:prices -- price-list.csv
// Columns: product_name, composition, registration_number, manufacturer. Run convert:drap first.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseCsv } from '../src/csv.js';
import { convertPriceList } from '../src/drap.js';

const file = process.argv[2];
if (!file) { console.error('Usage: npm run convert:prices -- <price-list.csv>'); process.exit(1); }
const COLUMNS = ['brand_name', 'generic_name', 'strength', 'dosage_form', 'manufacturer', 'registration_number', 'alternative_names'] as const;
// The same registration under the same name is the same product, whichever list it came from.
const key = (p: Record<string, unknown>) => `${String(p.registration_number).replace(/^0+/, '')}|${String(p.brand_name).toLowerCase()}`;
const known = new Set(parseCsv(readFileSync('data/medicines.csv', 'utf8')).map(key));
const all = convertPriceList(parseCsv(readFileSync(file, 'utf8')));
const human = all.filter((p) => !p.likely_veterinary);
const fresh = human.filter((p) => !known.has(key({ ...p })));
writeFileSync('data/price-index.csv', [COLUMNS.join(','), ...fresh.map((r) => COLUMNS.map((c) => `"${r[c].replaceAll('"', '""')}"`).join(','))].join('\n') + '\n');
console.log(`${all.length} products, ${all.length - human.length} likely veterinary, ${human.length - fresh.length} already listed, data/price-index.csv: ${fresh.length}`);
