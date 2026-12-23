import { MAX_IMAGE_BYTES } from '../config.js';
import type { ExtractedField, ScannedMedicine, ScanResult, ScanStage } from '../contract.js';
import type { Deps } from '../deps.js';
import { ApiError } from '../errors.js';
import { log } from '../http.js';
import { expandDosage, expandDuration, expandForm, expandFrequency, normaliseStrength } from './instructions.js';
import { matchMedicines, recordMissing, type MatchOutcome } from './medicine.service.js';
import type { Extraction } from './recognition/extraction.js';
import { sniffImageType } from './storage.service.js';

type RawField = Extraction['prescription_date'];

/** Enforces the status rules in code, because a schema cannot stop a model contradicting itself. */
export function toField(raw: RawField, expand: (s: string) => string = (s) => s): ExtractedField {
  const text = raw.as_written?.trim() || null;
  if (raw.status === 'recognized' && text && !text.includes('?')) return { value: expand(text), as_written: text, status: 'recognized' };
  if (raw.status === 'recognized' || raw.status === 'unclear') return { value: null, as_written: text, status: 'unclear' };
  // Claimed absent, yet text came back: something is on the paper, so a person should look.
  if (text) return { value: null, as_written: text, status: 'unclear' };
  return { value: null, as_written: null, status: raw.status };
}

const LABELS = { written_name: 'medicine name', strength: 'strength', dosage: 'dose', frequency: 'frequency', duration: 'duration', dosage_form: 'form' } as const;

export function buildMedicine(raw: Extraction['medicines'][number], { match, lookalikes }: MatchOutcome): ScannedMedicine {
  const dosage_form = toField(raw.dosage_form, expandForm);
  let ambiguousFrequency = false;
  const fields = {
    written_name: toField(raw.written_name),
    strength: toField(raw.strength),
    dosage: toField(raw.dosage, expandDosage),
    frequency: toField(raw.frequency, (s) => {
      const r = expandFrequency(s, dosage_form.value);
      ambiguousFrequency = r.ambiguous;
      return r.value;
    }),
    duration: toField(raw.duration, expandDuration),
    dosage_form,
  };

  const reasons: string[] = [];
  const unclear = (Object.keys(LABELS) as (keyof typeof LABELS)[]).filter((k) => fields[k].status === 'unclear').map((k) => LABELS[k]);
  if (unclear.length) reasons.push(`Could not read clearly: ${unclear.join(', ')}.`);
  // A medicine line always has a name on paper, so a "missing" one is a failed reading.
  if (!['recognized', 'unclear'].includes(fields.written_name.status)) reasons.push('No medicine name could be read on this line.');
  const others = [...new Set(raw.other_possible_names.map((n) => n.trim()).filter(Boolean))].slice(0, 3);
  if (others.length) reasons.push(`The handwriting could also be: ${others.join(', ')}.`);
  if (ambiguousFrequency) reasons.push('“OD” can mean once daily or right eye. Check which one is meant.');
  if (match.status === 'possible') reasons.push('The name is not an exact match in the medicine list.');
  if (match.status === 'none') reasons.push('The name was not found in the medicine list.');
  if (lookalikes.length) reasons.push(`Looks similar to a different medicine: ${lookalikes.slice(0, 3).join(', ')}.`);
  const strength = fields.strength.value;
  if (strength && match.known_strengths.length && !match.known_strengths.some((k) => normaliseStrength(k) === normaliseStrength(strength))) {
    reasons.push(`${strength} is not a listed strength for this medicine.`);
  }
  return { ...fields, notes: raw.notes?.trim() || null, match, requires_review: reasons.length > 0, review_reasons: reasons };
}

export function buildResult(scanId: string, x: Extraction, matches: MatchOutcome[], isDemo: boolean, timings: ScanResult['timings_ms']): ScanResult {
  const medicines = x.medicines.map((m, i) => buildMedicine(m, matches[i]!));
  const status = !x.is_prescription ? 'not_a_prescription'
    : !x.is_legible || !medicines.length ? 'unreadable'
    : medicines.some((m) => m.requires_review) ? 'review_required' : 'complete';
  const warnings: string[] = [];
  if (status === 'review_required') warnings.push('Some details need checking. Confirm them with a pharmacist or the prescribing doctor.');
  if (!isDemo && medicines.some((m) => m.match.is_demo)) warnings.push('The medicine list contains sample records only. Matches are for demonstration.');
  return {
    scan_id: scanId, status, prescription_date: toField(x.prescription_date), medicines,
    general_instructions: x.general_instructions?.trim() || null, warnings, is_demo: isDemo, timings_ms: timings,
  };
}

export async function analyzeScan(scanId: string, deps: Deps): Promise<ScanResult> {
  const { db, storage, recognizer } = deps;
  const started = Date.now();
  const [job] = await db.call<{ object_path: string }>('claim_scan', { p_id: scanId });
  if (!job) {
    const [existing] = await db.call('get_scan_stage', { p_id: scanId });
    throw existing
      ? new ApiError('already_submitted', 'This photo has already been sent. Start a new scan.')
      : new ApiError('not_found', 'This scan no longer exists. Start a new one.');
  }
  // Progress is a courtesy to the waiting screen, so a failed update must not fail the scan.
  const stage = (s: ScanStage) => db.call('set_scan_stage', { p_id: scanId, p_stage: s }).then(() => {}, () => {});

  try {
    const bytes = await storage.read(job.object_path);
    if (!bytes) throw new ApiError('image_missing', 'The photo did not finish uploading. Try again.');
    const contentType = sniffImageType(bytes);
    if (!contentType || bytes.length > MAX_IMAGE_BYTES) throw new ApiError('image_invalid', 'That file is not a photo MediScan can read. Use a JPEG or PNG.');

    // Clearing out abandoned uploads costs nothing extra while the model is working.
    const [extraction] = await Promise.all([
      recognizer.recognize({ bytes, contentType }),
      purgeExpired(deps).catch(() => log('purge_failed')),
    ]);
    const readDone = Date.now();
    const names = extraction.medicines.map((m) => {
      const f = toField(m.written_name);
      return { text: f.as_written, clear: f.status === 'recognized' };
    });
    const [matches] = await Promise.all([
      matchMedicines(db, names),
      stage('matching'),
    ]);
    const now = Date.now();
    const result = buildResult(scanId, extraction, matches, recognizer.isDemo, { read: readDone - started, match: now - readDone, total: now - started });
    await Promise.all([
      stage('done'),
      // Sample results and photos that are not prescriptions would only add noise to the review list.
      !recognizer.isDemo && extraction.is_prescription ? recordMissing(db, names, matches).catch(() => log('record_missing_failed')) : null,
    ]);
    log('scan', { provider: recognizer.name, status: result.status, medicines: result.medicines.length, read_ms: result.timings_ms.read, match_ms: result.timings_ms.match });
    return result;
  } catch (e) {
    await stage('failed');
    throw e;
  } finally {
    // Success or failure, the photo is gone before the response is sent.
    await storage.remove([job.object_path]).catch(() => log('image_delete_failed', { scan: scanId }));
  }
}

export async function purgeExpired({ db, storage }: Deps): Promise<number> {
  const old = await db.call<{ id: string; object_path: string }>('expired_scans');
  await storage.remove(old.map((o) => o.object_path));
  await db.call('delete_scans', { p_ids: old.map((o) => o.id) });
  return old.length;
}
