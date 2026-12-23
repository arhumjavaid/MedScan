import type { CatalogueMatch, ExtractedField, FieldStatus, ScannedMedicine, ScanResult } from '@/types';

// Anything unexpected fails closed: an unknown status is shown as unclear, a missing part is an error.
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => { if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('shape'); return v as Obj; };
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
const texts = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const num = (v: unknown) => (typeof v === 'number' ? v : 0);

export function parseField(v: unknown): ExtractedField {
  const o = obj(v);
  const status: FieldStatus = (['recognized', 'unclear', 'not_written', 'not_applicable'] as const).find((s) => s === o.status) ?? 'unclear';
  const value = text(o.value);
  if (status === 'recognized' && !value) return { value: null, as_written: text(o.as_written), status: 'unclear' };
  return { value: status === 'recognized' ? value : null, as_written: text(o.as_written), status };
}

function parseMatch(v: unknown): CatalogueMatch {
  const o = obj(v);
  const status = (['exact', 'possible', 'none'] as const).find((s) => s === o.status) ?? 'none';
  const exact = status === 'exact';
  return {
    status, matched_brand: exact ? text(o.matched_brand) : null, generic_name: exact ? text(o.generic_name) : null,
    known_strengths: texts(o.known_strengths), is_demo: o.is_demo === true,
    candidates: (Array.isArray(o.candidates) ? o.candidates : []).map(obj)
      .flatMap((c) => (text(c.brand_name) ? [{ brand_name: text(c.brand_name)!, generic_name: text(c.generic_name) }] : [])),
  };
}

function parseMedicine(v: unknown): ScannedMedicine {
  const o = obj(v);
  return {
    written_name: parseField(o.written_name), strength: parseField(o.strength), dosage: parseField(o.dosage),
    frequency: parseField(o.frequency), duration: parseField(o.duration), dosage_form: parseField(o.dosage_form),
    notes: text(o.notes), match: parseMatch(o.match), requires_review: o.requires_review !== false, review_reasons: texts(o.review_reasons),
  };
}

export function parseScanResult(v: unknown): ScanResult {
  const o = obj(v);
  const status = (['complete', 'review_required', 'unreadable', 'not_a_prescription'] as const).find((s) => s === o.status);
  if (!status || !text(o.scan_id) || !Array.isArray(o.medicines)) throw new Error('shape');
  const t = obj(o.timings_ms ?? {});
  return {
    scan_id: text(o.scan_id)!, status, prescription_date: parseField(o.prescription_date), medicines: o.medicines.map(parseMedicine),
    general_instructions: text(o.general_instructions), warnings: texts(o.warnings), is_demo: o.is_demo === true,
    timings_ms: { read: num(t.read), match: num(t.match), total: num(t.total) },
  };
}
