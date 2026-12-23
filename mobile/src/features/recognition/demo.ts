import type { CatalogueMatch, ExtractedField, ScanResult } from '@/types';

// DEMO MODE ONLY. Used when no backend address is configured. Every medicine here is invented,
// and the screen, history and PDF all label the result as a sample.
const read = (value: string, as_written = value): ExtractedField => ({ value, as_written, status: 'recognized' });
const unclear = (as_written: string): ExtractedField => ({ value: null, as_written, status: 'unclear' });
const missing: ExtractedField = { value: null, as_written: null, status: 'not_written' };
const match = (m: Partial<CatalogueMatch>): CatalogueMatch =>
  ({ status: 'none', matched_brand: null, generic_name: null, known_strengths: [], candidates: [], is_demo: true, ...m });

export const demoResult = (scanId: string): ScanResult => ({
  scan_id: scanId, status: 'review_required', prescription_date: read('12/3/26'), is_demo: true,
  medicines: [
    {
      written_name: read('Samplol'), strength: read('500 mg'), dosage: read('1 tablet', '1 tab'), frequency: read('Twice daily', 'BD'),
      duration: read('5 days', '5/7'), dosage_form: read('Tablet', 'Tab'), notes: 'after food', requires_review: false, review_reasons: [],
      match: match({ status: 'exact', matched_brand: 'Samplol', generic_name: 'demo-acetamol', known_strengths: ['120 mg/5 ml', '500 mg'] }),
    },
    {
      written_name: unclear('Demox?l'), strength: unclear('2?0 mg'), dosage: read('1 capsule', '1 cap'), frequency: read('Three times daily', 'TDS'),
      duration: missing, dosage_form: read('Capsule', 'Cap'), notes: null, requires_review: true,
      review_reasons: ['Could not read clearly: medicine name, strength.', 'The handwriting could also be: Demoxil, Demoxal.', 'The name is not an exact match in the medicine list.'],
      match: match({ status: 'possible', candidates: [{ brand_name: 'Demoxal', generic_name: 'demo-oxaline' }, { brand_name: 'Demoxil', generic_name: 'demo-cillin' }] }),
    },
    {
      written_name: read('Mockirizine'), strength: read('10 mg'), dosage: missing, frequency: read('At bedtime', 'HS'), duration: read('7 days', 'x 7 days'),
      dosage_form: missing, notes: null, requires_review: false, review_reasons: [],
      match: match({ status: 'exact', matched_brand: 'Mockirizine', generic_name: 'demo-tirizine', known_strengths: ['10 mg'] }),
    },
  ],
  general_instructions: 'Review after 1 week',
  warnings: ['Some details need checking. Confirm them with a pharmacist or the prescribing doctor.'],
  timings_ms: { read: 0, match: 0, total: 0 },
});
