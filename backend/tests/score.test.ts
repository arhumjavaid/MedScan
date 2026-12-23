import { expect, test } from 'vitest';
import { scoreSample } from '../eval/score.js';
import { SAMPLE_EXTRACTION } from '../src/services/recognition/providers/mock.js';

const tally = (o: { outcome: string }[]) => o.reduce<Record<string, number>>((a, x) => ({ ...a, [x.outcome]: (a[x.outcome] ?? 0) + 1 }), {});
const samplol = { written_name: 'Samplol', strength: '500mg', dosage: '1 tab', frequency: 'twice daily', duration: '5 days' };
const only = (i: number) => ({ ...SAMPLE_EXTRACTION, medicines: [SAMPLE_EXTRACTION.medicines[i]!] });

test('equivalent notation is correct', () => expect(tally(scoreSample({ medicines: [samplol] }, only(0)))).toEqual({ correct: 5 }));
test('wrong, invented and unclear are told apart', () => {
  expect(tally(scoreSample({ medicines: [{ ...samplol, strength: '50 mg', duration: null }] }, only(0)))).toEqual({ correct: 3, wrong: 1, invented: 1 });
  const t = { written_name: 'Demoxil', strength: '250 mg', dosage: '1 cap', frequency: 'TDS', duration: null, illegible: ['strength' as const] };
  expect(tally(scoreSample({ medicines: [t] }, only(1)))).toEqual({ abstained: 1, flagged: 1, correct: 3 });
});
test('missed and extra lines both count', () => {
  expect(tally(scoreSample({ medicines: [samplol] }, { ...SAMPLE_EXTRACTION, medicines: [] }))).toEqual({ missed: 5 });
  expect(tally(scoreSample({ medicines: [] }, only(0)))).toEqual({ invented: 1 });
});
