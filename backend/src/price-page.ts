// Reads one page of DRAP's public price index (e.dra.gov.pk/public/price).
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = (html = '') => html.replace(/<[^>]+>/g, ' ')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, dec, hex, name) => (dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : ENTITIES[name.toLowerCase()] ?? m))
  .replace(/\s+/g, ' ').trim();

export type PriceRow = Record<'product_name' | 'composition' | 'registration_number' | 'manufacturer', string>;

export function parsePricePage(html: string): { rows: PriceRow[]; lastPage: number } {
  const body = html.slice(html.indexOf('<tbody'), html.indexOf('</tbody>'));
  const rows = (body.match(/<tr class="hover[\s\S]*?<\/tr>/g) ?? []).map((tr) => {
    const cells = tr.match(/<td[\s\S]*?<\/td>/g) ?? [];
    const lines = (cell = '') => [...cell.matchAll(/<div class="[^"]*\btext-sm\b[^"]*">([\s\S]*?)<\/div>/g)].map((m) => text(m[1]));
    const [product_name = '', composition = ''] = lines(cells[0]);
    return { product_name, composition, registration_number: text(cells[1]), manufacturer: lines(cells[2])[0] ?? '' };
  });
  return { rows, lastPage: Math.max(0, ...[...html.matchAll(/price\?page=(\d+)/g)].map((m) => +m[1]!)) };
}
