// The API contract. Types only: the mobile app imports this file with `import type`,
// and a future pharmacy web client can do the same.

export type FieldStatus = 'recognized' | 'unclear' | 'not_written' | 'not_applicable';

export interface ExtractedField {
  /** Readable form. Differs from as_written only when a standard abbreviation was expanded. */
  value: string | null;
  /** What the doctor wrote, character for character as far as it could be read. */
  as_written: string | null;
  status: FieldStatus;
}

export type MatchStatus =
  /** The written name equals a catalogue name. */
  | 'exact'
  /** Close to one or more catalogue names. Nothing is chosen for the user. */
  | 'possible'
  | 'none';

export interface CatalogueCandidate {
  brand_name: string;
  generic_name: string | null;
}

/** Everything here comes from the medicine catalogue, never from the handwriting. */
export interface CatalogueMatch {
  status: MatchStatus;
  matched_brand: string | null;
  generic_name: string | null;
  known_strengths: string[];
  candidates: CatalogueCandidate[];
  is_demo: boolean;
}

export interface ScannedMedicine {
  written_name: ExtractedField;
  strength: ExtractedField;
  dosage: ExtractedField;
  frequency: ExtractedField;
  duration: ExtractedField;
  dosage_form: ExtractedField;
  notes: string | null;
  match: CatalogueMatch;
  requires_review: boolean;
  review_reasons: string[];
}

export type ScanStatus = 'complete' | 'review_required' | 'unreadable' | 'not_a_prescription';

export interface ScanResult {
  scan_id: string;
  status: ScanStatus;
  prescription_date: ExtractedField;
  medicines: ScannedMedicine[];
  general_instructions: string | null;
  warnings: string[];
  /** True when the result is a fixed sample rather than a reading of the photo. */
  is_demo: boolean;
  timings_ms: { read: number; match: number; total: number };
}

export interface CreateUploadRequest {
  content_type: 'image/jpeg' | 'image/png' | 'image/webp';
  size_bytes: number;
}
export interface CreateUploadResponse {
  scan_id: string;
  /** Send the raw image bytes here with PUT and a matching content-type header. */
  upload_url: string;
}

export type ScanStage = 'awaiting_upload' | 'reading' | 'matching' | 'finishing' | 'done' | 'failed';
export interface ScanStatusResponse { stage: ScanStage }

export interface MedicineSearchResponse {
  medicines: {
    id: string;
    brand_name: string;
    generic_name: string | null;
    strength: string | null;
    dosage_form: string | null;
    manufacturer: string | null;
    is_demo: boolean;
  }[];
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  is_demo: boolean;
  catalogue: { total: number; demo: number } | null;
}

export type ApiErrorCode =
  | 'invalid_request' | 'unauthorized' | 'not_found' | 'already_submitted' | 'image_missing'
  | 'image_invalid' | 'rate_limited' | 'provider_timeout' | 'provider_failed'
  | 'not_configured' | 'internal';
export interface ApiErrorBody { error: { code: ApiErrorCode; message: string } }
