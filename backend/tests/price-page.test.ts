import { expect, test } from 'vitest';
import { parsePricePage } from '../src/price-page.js';

test('reads a price index page', () => {
  const html = `<a href="https://x/public/price?page=2">2</a><a href="https://x/public/price?page=31">31</a><table><tbody class="b">
    <tr class="hover:bg-emerald-50"><td><div class="text-sm font-medium">Zed &amp; Co 5mg</div><div class="max-w-[200px] text-sm text-gray-500">Testol&#039;s 5mg</div></td>
    <td class="text-sm"> 012345 </td><td><div class="text-sm">Maker</div><div class="text-sm">DML: 1</div></td></tr></tbody></table>`;
  expect(parsePricePage(html)).toEqual({ lastPage: 31, rows: [{ product_name: 'Zed & Co 5mg', composition: "Testol's 5mg", registration_number: '012345', manufacturer: 'Maker' }] });
});
