// Downloads DRAP's public price index, one page at a time with a pause (about 20 minutes). Writes nothing to the database.
//   npm run fetch:prices              all pages
//   npm run fetch:prices -- --pages 3 a quick check
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { parsePricePage, type PriceRow } from '../src/price-page.js';

const { values } = parseArgs({ options: { pages: { type: 'string' } } });
const all: PriceRow[] = [];
let last = 1;
for (let page = 1; page <= last; page++) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`https://e.dra.gov.pk/public/price?page=${page}`, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; medicine-list-reader)' }, signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { rows, lastPage } = parsePricePage(await res.text());
      // An empty page means the layout changed. Stop instead of saving a partial list that looks complete.
      if (!rows.length || rows.some((r) => !r.product_name || !r.registration_number)) throw new Error('page layout not recognised');
      all.push(...rows);
      if (page === 1) last = Math.min(lastPage, values.pages ? Number(values.pages) : Infinity);
      break;
    } catch (e) {
      if (attempt === 4) { console.error(`Stopped at page ${page}: ${(e as Error).message}. Nothing was saved.`); process.exit(1); }
      await sleep(attempt * 10_000);
    }
  }
  if (page % 100 === 0) console.log(`${page} of ${last}`);
  await sleep(300);
}
const COLUMNS = ['product_name', 'composition', 'registration_number', 'manufacturer'] as const;
mkdirSync('data', { recursive: true });
writeFileSync('data/price-list.csv', [COLUMNS.join(','), ...all.map((r) => COLUMNS.map((c) => `"${r[c].replaceAll('"', '""')}"`).join(','))].join('\n') + '\n');
console.log(`data/price-list.csv: ${all.length} rows from ${last} pages`);
