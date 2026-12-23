import type { EditableField, Edits, FieldStatus, Prescription } from '@/types';

export const FIELD_LABELS: Record<EditableField, string> = {
  written_name: 'Medicine name', strength: 'Strength', dosage: 'Dose', frequency: 'Frequency', duration: 'Duration', notes: 'Notes',
};
export const EDITABLE_FIELDS = Object.keys(FIELD_LABELS) as EditableField[];

export interface DisplayField {
  /** What to show. Null when there is nothing certain to show. */
  text: string | null;
  state: FieldStatus | 'corrected';
  /** What was read from the paper, for comparison. */
  asWritten: string | null;
}

/** The value the scan produced, before any correction. */
export function originalText(p: Prescription, index: number, field: EditableField): string | null {
  const m = p.result.medicines[index]!;
  return field === 'notes' ? m.notes : m[field].value;
}

export function displayField(p: Prescription, index: number, field: EditableField): DisplayField {
  const m = p.result.medicines[index]!;
  const asWritten = field === 'notes' ? m.notes : m[field].as_written;
  const edit = p.edits[index]?.[field];
  if (edit !== undefined) return { text: edit, state: 'corrected', asWritten };
  if (field === 'notes') return { text: m.notes, state: m.notes ? 'recognized' : 'not_written', asWritten };
  return { text: m[field].value, state: m[field].status, asWritten };
}

/** Records only real differences. Blank, or the same as the scan, means "no correction". */
export function applyEdits(p: Prescription, draft: Edits): Edits {
  const out: Edits = {};
  for (const [key, fields] of Object.entries(draft)) {
    const index = Number(key);
    for (const field of EDITABLE_FIELDS) {
      const value = fields[field]?.trim();
      if (value && value !== originalText(p, index, field)) (out[index] ??= {})[field] = value;
    }
  }
  return out;
}

export function medicineTitle(p: Prescription, index: number): string {
  const f = displayField(p, index, 'written_name');
  return f.text ?? (f.asWritten ? `${f.asWritten}` : 'Name not readable');
}

export const hasEdits = (p: Prescription) => Object.keys(p.edits).length > 0;
