import type { Extraction } from '../src/services/recognition/extraction.js';
import { expandDosage, expandDuration, expandFrequency, normaliseStrength } from '../src/services/instructions.js';
import { toField } from '../src/services/prescription.service.js';

export const FIELDS = ['written_name', 'strength', 'dosage', 'frequency', 'duration'] as const;
type FieldName = (typeof FIELDS)[number];

/** Human-verified truth. null means not written. List a field in `illegible` if experts could not read it. */
export interface TruthMedicine extends Record<FieldName, string | null> { illegible?: FieldName[] }
export interface Truth { medicines: TruthMedicine[] }

/**
 * correct:   the right text, or correctly reported as not written
 * wrong:     stated with certainty but different. The dangerous one.
 * invented:  a value where the paper has none. Also dangerous.
 * abstained: flagged unclear although a person could read it. Safe but unhelpful.
 * missed:    reported as not written although it is there
 * flagged:   unclear, and people could not read it either. The right answer.
 */
export type Outcome = 'correct' | 'wrong' | 'invented' | 'abstained' | 'missed' | 'flagged';

const canon = (field: FieldName, s: string) => {
  const v = field === 'frequency' ? expandFrequency(s, 'Tablet').value : field === 'duration' ? expandDuration(s)
    : field === 'dosage' ? expandDosage(s) : field === 'strength' ? normaliseStrength(s) : s;
  return v.toLowerCase().replace(/[^\p{L}\p{N}.%/+]/gu, '');
};

export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

export function scoreSample(truth: Truth, got: Extraction): { field: FieldName; outcome: Outcome }[] {
  const left = [...got.medicines];
  const out: { field: FieldName; outcome: Outcome }[] = [];
  for (const t of truth.medicines) {
    // Pair by closest name, so one skipped line does not make every later line look wrong.
    const cost = (m: Extraction['medicines'][number]) => {
      const a = (t.written_name ?? '').toLowerCase(), b = (m.written_name.as_written ?? '').toLowerCase();
      return distance(a, b) / Math.max(a.length, b.length, 1);
    };
    const best = left.map(cost).reduce((bi, c, i, all) => (bi < 0 || c < all[bi]! ? i : bi), -1);
    const m = best >= 0 && cost(left[best]!) <= 0.7 ? left.splice(best, 1)[0] : undefined;
    for (const field of FIELDS) {
      const want = t[field], f = m && toField(m[field]);
      let outcome: Outcome;
      if (t.illegible?.includes(field)) outcome = !f || f.status === 'not_written' ? 'missed' : f.status === 'unclear' ? 'flagged' : 'wrong';
      else if (!f) outcome = want === null ? 'correct' : 'missed';
      else if (f.status === 'unclear') outcome = 'abstained';
      else if (f.status !== 'recognized') outcome = want === null ? 'correct' : 'missed';
      else if (want === null) outcome = 'invented';
      else outcome = canon(field, f.as_written!) === canon(field, want) ? 'correct' : 'wrong';
      out.push({ field, outcome });
    }
  }
  // Extra lines are medicines that are not on the paper.
  for (const extra of left) if (toField(extra.written_name).status === 'recognized') out.push({ field: 'written_name', outcome: 'invented' });
  return out;
}
