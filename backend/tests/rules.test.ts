import { expect, test } from 'vitest';
import { loadConfig } from '../src/config.js';
import { parseCsv } from '../src/csv.js';
import type { MedicineRow } from '../src/repositories/db.js';
import { expandDosage, expandDuration, expandFrequency } from '../src/services/instructions.js';
import { decideMatch } from '../src/services/medicine.service.js';
import { buildMedicine, toField } from '../src/services/prescription.service.js';
import { createRecognizer } from '../src/services/recognition/index.js';
import { SAMPLE_EXTRACTION } from '../src/services/recognition/providers/mock.js';

const row = (o: Partial<MedicineRow>): MedicineRow => ({
  query_index: 0, brand_name: 'Alpha', generic_name: 'a', strength: '500 mg', dosage_form: null, manufacturer: null, is_demo: false, is_exact: true, similarity: 1, ...o,
});
const none = decideMatch([], true);

test('shorthand expands from the fixed table only', () => {
  expect(expandFrequency('B.D.', 'Tablet').value).toBe('Twice daily');
  expect(expandFrequency('1+0+1', null).value).toBe('1 morning, 0 afternoon, 1 night');
  expect(expandFrequency('q6h', null).value).toBe('Every 6 hours');
  expect(expandFrequency('wibble', null).value).toBe('wibble');
  expect(expandDuration('5/7')).toBe('5 days');
  expect(expandDuration('x 1 week')).toBe('1 week');
  expect(expandDuration('2/52')).toBe('2 weeks');
  expect(expandDuration('till finished')).toBe('till finished');
  expect(expandDosage('1 tab')).toBe('1 tablet');
  expect(expandDosage('5 ml')).toBe('5 ml');
});

test('OD is not expanded where it could mean right eye', () => {
  expect(expandFrequency('OD', 'Tablet')).toEqual({ value: 'Once daily', ambiguous: false });
  expect(expandFrequency('OD', 'Drops')).toEqual({ value: 'OD', ambiguous: true });
  expect(expandFrequency('OD', null).ambiguous).toBe(true);
});

test('contradictory model output is downgraded, never trusted', () => {
  expect(toField({ as_written: null, status: 'recognized' }).status).toBe('unclear');
  expect(toField({ as_written: '5?0 mg', status: 'recognized' })).toEqual({ value: null, as_written: '5?0 mg', status: 'unclear' });
  expect(toField({ as_written: 'BD', status: 'not_written' }).status).toBe('unclear');
  expect(toField({ as_written: ' ', status: 'not_written' })).toEqual({ value: null, as_written: null, status: 'not_written' });
});

test('a similar name is offered, never chosen', () => {
  const { match } = decideMatch([row({ brand_name: 'Alphax', is_exact: false, similarity: 0.95 })], true);
  expect(match).toMatchObject({ status: 'possible', matched_brand: null, generic_name: null });
  expect(match.candidates).toHaveLength(1);
});

test('an unclear name never becomes an exact match', () => {
  expect(decideMatch([row({})], false).match).toMatchObject({ status: 'possible', matched_brand: null });
});

test('one name shared by two different medicines is ambiguous', () => {
  expect(decideMatch([row({}), row({ generic_name: 'b' })], true).match.status).toBe('possible');
});

test('a generic name confirms the generic but no brand', () => {
  expect(decideMatch([row({ brand_name: 'X' }), row({ brand_name: 'Y' })], true).match).toMatchObject({ status: 'exact', matched_brand: null, generic_name: 'a' });
});

test('look-alikes and unlisted strengths force review', () => {
  const outcome = decideMatch([row({ strength: '250 mg' }), row({ brand_name: 'Alphy', generic_name: 'b', is_exact: false, similarity: 0.6 })], true);
  const m = buildMedicine({ ...SAMPLE_EXTRACTION.medicines[0]!, written_name: { as_written: 'Alpha', status: 'recognized' } }, outcome);
  expect(m.requires_review).toBe(true);
  expect(m.review_reasons.join(' ')).toMatch(/Alphy/);
  expect(m.review_reasons.join(' ')).toMatch(/not a listed strength/);
});

test('missing instructions stay missing', () => {
  const m = buildMedicine(SAMPLE_EXTRACTION.medicines[1]!, none);
  expect(m.duration).toEqual({ value: null, as_written: null, status: 'not_written' });
});

test('a missing key is an error, not a silent demo', () => {
  expect(() => createRecognizer(loadConfig({ RECOGNITION_PROVIDER: 'gemini' }))).toThrow(/not set up/);
  expect(() => createRecognizer(loadConfig({}))).toThrow(/not set up/);
});

test('csv handles quotes, commas and newlines', () => {
  expect(parseCsv('a,b\r\n"x, ""y""","1\n2"\r\n')).toEqual([{ a: 'x, "y"', b: '1\n2' }]);
});
