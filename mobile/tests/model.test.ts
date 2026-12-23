import { applyEdits, displayField, medicineTitle } from '@/features/prescriptions/model';
import { demoResult } from '@/features/recognition/demo';
import { judgeQuality } from '@/features/scanning/image';
import { parseField, parseScanResult } from '@/services/api/parse';
import { buildPdfHtml } from '@/services/pdf/html';
import type { Prescription } from '@/types';

const make = (o: Partial<Prescription> = {}): Prescription => ({
  id: 'abc', scannedAt: '2026-12-22T10:00:00Z', result: demoResult('abc'), edits: {}, photoUri: null, thumbnail: null, saved: false, ...o,
});

describe('editing', () => {
  test('a correction sits on top of the original without changing it', () => {
    const p = make();
    const before = JSON.stringify(p.result);
    const edited = { ...p, edits: applyEdits(p, { 1: { written_name: ' Demoxil ', duration: '7 days' } }) };
    expect(displayField(edited, 1, 'written_name')).toEqual({ text: 'Demoxil', state: 'corrected', asWritten: 'Demox?l' });
    expect(displayField(edited, 1, 'duration')).toEqual({ text: '7 days', state: 'corrected', asWritten: null });
    expect(medicineTitle(edited, 1)).toBe('Demoxil');
    expect(JSON.stringify(edited.result)).toBe(before);
  });
  test('blank or unchanged values are not corrections', () => {
    expect(applyEdits(make(), { 0: { strength: '500 mg', frequency: '', notes: 'after food' } })).toEqual({});
  });
});

describe('response validation', () => {
  test('a valid result survives unchanged', () => {
    expect(parseScanResult(JSON.parse(JSON.stringify(demoResult('x'))))).toEqual(demoResult('x'));
  });
  test('unknown or contradictory fields fail towards unclear', () => {
    expect(parseField({ value: '5 mg', as_written: '5 mg', status: 'surely' })).toEqual({ value: null, as_written: '5 mg', status: 'unclear' });
    expect(parseField({ value: null, as_written: null, status: 'recognized' }).status).toBe('unclear');
    expect(parseField({ value: '5 mg', as_written: null, status: 'not_written' }).value).toBeNull();
  });
  test('broken shapes are rejected', () => {
    for (const bad of [null, 'x', {}, { scan_id: 'a', status: 'complete' }, { scan_id: 'a', status: 'nope', medicines: [] }, { scan_id: 'a', status: 'complete', medicines: [{}] }]) {
      expect(() => parseScanResult(bad)).toThrow();
    }
  });
  test('a brand is never claimed on an inexact match', () => {
    const raw = JSON.parse(JSON.stringify(demoResult('x')));
    raw.medicines[1].match.matched_brand = 'Demoxil';
    expect(parseScanResult(raw).medicines[1]!.match.matched_brand).toBeNull();
  });
});

describe('pdf', () => {
  test('carries the disclaimer, uncertainty, corrections and demo label', () => {
    const p = make();
    const html = buildPdfHtml({ ...p, edits: { 0: { strength: '250 mg' } } }, null);
    expect(html).toContain('This document is not a replacement for the original doctor&#39;s prescription');
    expect(html).toContain('Unclear');
    expect(html).toContain('Not written on the prescription');
    expect(html).toMatch(/250 mg <span class="tag edited">Corrected by user<\/span><div class="was">Scan read: 500 mg/);
    expect(html).toContain('Sample from demo mode');
    expect(html).not.toContain('<img');
  });
  test('escapes text and includes the photo only when given', () => {
    const html = buildPdfHtml(make({ edits: { 0: { notes: '<img src=x onerror=1>' } } }), 'data:image/jpeg;base64,AA');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('<img src="data:image/jpeg;base64,AA">');
  });
});

test('photo quality warnings', () => {
  expect(judgeQuality(400, 0.2)).toBe('small');
  expect(judgeQuality(1500, 0.01)).toBe('blurry');
  expect(judgeQuality(1500, 0.12)).toBeNull();
});
