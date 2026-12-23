import type { Extraction } from '../extraction.js';
import type { Recognizer } from '../types.js';

const ok = (as_written: string) => ({ as_written, status: 'recognized' as const });
const unclear = (as_written: string | null) => ({ as_written, status: 'unclear' as const });
const missing = { as_written: null, status: 'not_written' as const };

/** DEVELOPMENT ONLY. A fixed sample with invented medicines. It never looks at the photo. */
export const SAMPLE_EXTRACTION: Extraction = {
  is_prescription: true,
  is_legible: true,
  prescription_date: ok('12/3/26'),
  medicines: [
    {
      written_name: ok('Samplol'), other_possible_names: [], strength: ok('500 mg'), dosage: ok('1 tab'),
      frequency: ok('BD'), duration: ok('5/7'), dosage_form: ok('Tab'), notes: 'after food',
    },
    {
      written_name: unclear('Demox?l'), other_possible_names: ['Demoxil', 'Demoxal'], strength: unclear('2?0 mg'), dosage: ok('1 cap'),
      frequency: ok('TDS'), duration: missing, dosage_form: ok('Cap'), notes: null,
    },
    {
      written_name: ok('Mockirizine'), other_possible_names: [], strength: ok('10 mg'), dosage: missing,
      frequency: ok('HS'), duration: ok('x 7 days'), dosage_form: missing, notes: null,
    },
  ],
  general_instructions: 'Review after 1 week',
};

export const mockRecognizer: Recognizer = {
  name: 'mock',
  isDemo: true,
  recognize: async () => structuredClone(SAMPLE_EXTRACTION),
};
