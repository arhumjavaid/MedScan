import type { ScanResult } from '../../../backend/src/contract';
export type * from '../../../backend/src/contract';

export type EditableField = 'written_name' | 'strength' | 'dosage' | 'frequency' | 'duration' | 'notes';
export type Edits = Record<number, Partial<Record<EditableField, string>>>;

export interface Photo { uri: string; width: number; height: number }

export interface Prescription {
  id: string;
  scannedAt: string;
  /** The extraction exactly as it came back. Never modified; corrections live in `edits`. */
  result: ScanResult;
  edits: Edits;
  photoUri: string | null;
  /** Small data URI for the history list. Only present when the photo was saved. */
  thumbnail: string | null;
  saved: boolean;
}
