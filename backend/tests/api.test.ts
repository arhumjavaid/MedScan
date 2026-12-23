import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { GET as search } from '../api/medicines/search.js';
import { GET as purge } from '../api/maintenance/purge.js';
import { POST as analyze } from '../api/scans/analyze.js';
import { POST as createUpload } from '../api/scans/create-upload.js';
import { GET as status } from '../api/scans/status.js';
import type { ScanResult } from '../src/contract.js';
import { setDeps } from '../src/deps.js';
import { geminiRecognizer } from '../src/services/recognition/providers/gemini.js';
import { parseAnswer } from '../src/services/recognition/extraction.js';
import { groqRecognizer } from '../src/services/recognition/providers/groq.js';
import { mockRecognizer, SAMPLE_EXTRACTION } from '../src/services/recognition/providers/mock.js';
import { localDeps } from '../scripts/local-deps.js';

let ctx: Awaited<ReturnType<typeof localDeps>>;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
let ip = 0;
const post = (fn: (r: Request) => Promise<Response>, body: unknown, addr = `10.0.0.${++ip}`) =>
  fn(new Request('http://x/api', { method: 'POST', body: JSON.stringify(body), headers: { 'x-real-ip': addr } }));
const get = (fn: (r: Request) => Promise<Response>, qs = '', headers = {}) => fn(new Request(`http://x/api?${qs}`, { headers }));
const upload = async (bytes: Uint8Array | null = JPEG) => {
  const { scan_id } = await (await post(createUpload, { content_type: 'image/jpeg', size_bytes: 7 })).json() as { scan_id: string };
  if (bytes) ctx.files.set(`incoming/${scan_id}`, bytes);
  return scan_id;
};

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  ctx = await localDeps('http://local', { CRON_SECRET: 'test-secret-123456' });
  setDeps(ctx.deps);
});
afterEach(() => { vi.unstubAllGlobals(); ctx.deps.recognizer = mockRecognizer; });

test('a full scan returns a labelled demo result and deletes the photo', async () => {
  const scan_id = await upload();
  const res = await post(analyze, { scan_id });
  expect(res.status).toBe(200);
  const r = await res.json() as ScanResult;
  expect(r).toMatchObject({ scan_id, status: 'review_required', is_demo: true });
  expect(r.medicines[0]).toMatchObject({
    written_name: { value: 'Samplol' }, frequency: { value: 'Twice daily', as_written: 'BD' }, duration: { value: '5 days' },
    match: { status: 'exact', generic_name: 'demo-acetamol' }, requires_review: false,
  });
  // "Demox?l" fits two catalogue names, so both are offered and neither is picked.
  expect(r.medicines[1]!.match).toMatchObject({ status: 'possible', matched_brand: null });
  expect(r.medicines[1]!.match.candidates.map((c) => c.brand_name)).toEqual(expect.arrayContaining(['Demoxil', 'Demoxal']));
  expect(ctx.files.size).toBe(0);
  expect(await (await get(status, `scan_id=${scan_id}`)).json()).toEqual({ stage: 'done' });
});

test('parallel submits of one scan run the model once', async () => {
  const scan_id = await upload();
  const spy = vi.fn(mockRecognizer.recognize);
  ctx.deps.recognizer = { ...mockRecognizer, recognize: spy };
  const codes = (await Promise.all([1, 2, 3].map(() => post(analyze, { scan_id })))).map((r) => r.status).sort();
  expect(codes).toEqual([200, 409, 409]);
  expect(spy).toHaveBeenCalledTimes(1);
});

test('bad input is rejected with a stable error code', async () => {
  const code = async (r: Response) => [r.status, (await r.json() as any).error.code];
  expect(await code(await post(createUpload, { content_type: 'application/pdf', size_bytes: 5 }))).toEqual([400, 'invalid_request']);
  expect(await code(await post(createUpload, { content_type: 'image/jpeg', size_bytes: 9e9 }))).toEqual([400, 'invalid_request']);
  expect(await code(await post(analyze, { scan_id: '../../etc' }))).toEqual([400, 'invalid_request']);
  expect(await code(await post(analyze, { scan_id: crypto.randomUUID() }))).toEqual([404, 'not_found']);
  expect(await code(await post(analyze, { scan_id: await upload(null) }))).toEqual([409, 'image_missing']);
  expect(await code(await post(analyze, { scan_id: await upload(new TextEncoder().encode('<svg onload=x>')) }))).toEqual([422, 'image_invalid']);
});

test('a provider failure still deletes the photo and leaks nothing', async () => {
  ctx.deps.recognizer = geminiRecognizer('k', 'm');
  vi.stubGlobal('fetch', async () => new Response('PATIENT SECRET', { status: 500 }));
  const res = await post(analyze, { scan_id: await upload() });
  expect(res.status).toBe(502);
  expect(await res.text()).not.toContain('SECRET');
  expect(ctx.files.size).toBe(0);
});

/** The sample as a provider would send it. */
const plain = ({ as_written, status }: { as_written: string | null; status: string }) => as_written ?? (status === 'unclear' ? '?' : null);
const ANSWER = JSON.stringify({
  ...SAMPLE_EXTRACTION, prescription_date: plain(SAMPLE_EXTRACTION.prescription_date),
  medicines: SAMPLE_EXTRACTION.medicines.map((m) => ({
    ...m, written_name: plain(m.written_name), strength: plain(m.strength), dosage: plain(m.dosage),
    frequency: plain(m.frequency), duration: plain(m.duration), dosage_form: plain(m.dosage_form),
  })),
});

test('a mark of doubt is never lost, and blanks are not readings', () => {
  const [m] = parseAnswer({ ...JSON.parse(ANSWER), medicines: [{ ...JSON.parse(ANSWER).medicines[0], written_name: 'Demoxil?', strength: '?', dosage: ' ', frequency: ' BD ' }] }).medicines;
  expect(m).toMatchObject({
    written_name: { as_written: 'Demoxil?', status: 'unclear' }, strength: { as_written: null, status: 'unclear' },
    dosage: { as_written: null, status: 'not_written' }, frequency: { as_written: 'BD', status: 'recognized' },
  });
});

test('an answer that was cut off asks for two photos instead of a retry', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ error: { message: 'max completion tokens reached before generating a valid document' } }, { status: 400 }));
  await expect(groqRecognizer('k', 'm').recognize({ bytes: JPEG, contentType: 'image/jpeg' })).rejects.toThrow(/top half/);
});

test.each([
  ['gemini', geminiRecognizer('k', 'm'), { candidates: [{ content: { parts: [{ text: ANSWER }] } }] }],
  ['groq', groqRecognizer('k', 'm'), { choices: [{ message: { content: ANSWER } }] }],
])('%s responses are parsed and validated', async (_n, provider, body) => {
  const image = { bytes: JPEG, contentType: 'image/jpeg' as const };
  vi.stubGlobal('fetch', async () => Response.json(body));
  expect(await provider.recognize(image)).toEqual(SAMPLE_EXTRACTION);
  vi.stubGlobal('fetch', async () => Response.json({}));
  await expect(provider.recognize(image)).rejects.toMatchObject({ code: 'provider_failed' });
});

test('rate limit applies per address', async () => {
  const codes: number[] = [];
  for (let i = 0; i < 21; i++) codes.push((await post(createUpload, { content_type: 'image/jpeg', size_bytes: 7 }, '9.9.9.9')).status);
  expect(codes.filter((c) => c === 200)).toHaveLength(20);
  expect(codes.at(-1)).toBe(429);
});

test('medicine search is fuzzy and needs two letters', async () => {
  const { medicines } = await (await get(search, 'q=samplool')).json() as any;
  expect(medicines[0].brand_name).toBe('Samplol');
  expect((await get(search, 'q=s')).status).toBe(400);
});

test('purge needs the secret and removes abandoned uploads', async () => {
  const scan_id = await upload();
  await ctx.pg.query(`update scan_jobs set created_at = now() - interval '4 hours' where id = $1`, [scan_id]);
  expect((await get(purge)).status).toBe(401);
  const res = await get(purge, '', { authorization: 'Bearer test-secret-123456' });
  expect(await res.json()).toEqual({ purged: 1 });
  expect(ctx.files.has(`incoming/${scan_id}`)).toBe(false);
});

test('anonymous database roles can read and call nothing', async () => {
  for (const q of ['select * from medicines', 'select * from scan_jobs', 'select * from missing_medicines', `select * from search_medicines('sam', 5)`]) {
    await ctx.pg.exec('set role anon');
    await expect(ctx.pg.query(q)).rejects.toThrow(/permission denied/);
    await ctx.pg.exec('reset role');
  }
});

test('the catalogue refuses real records without a verification date', async () => {
  await expect(ctx.pg.query(`insert into medicines (brand_name, source) values ('X', 'y')`)).rejects.toThrow(/verified_unless_demo/);
});

const missing = async () => (await ctx.pg.query<any>('select * from missing_medicines order by name')).rows;
const scanNames = async (...names: [string, 'recognized' | 'unclear'][]) => {
  const base = SAMPLE_EXTRACTION.medicines[0]!;
  ctx.deps.recognizer = { name: 'x', isDemo: false, recognize: async () => ({
    ...SAMPLE_EXTRACTION, medicines: names.map(([as_written, status]) => ({ ...base, written_name: { as_written, status } })),
  }) };
  return (await (await post(analyze, { scan_id: await upload() })).json()) as ScanResult;
};

test('clearly read unknown names are listed for review, by name only', async () => {
  await scanNames(['Tab. Zzunknown', 'recognized'], ['Samplol', 'recognized'], ['Zzblurry', 'unclear']);
  await scanNames(['zzUNKNOWN', 'recognized']);
  expect(await missing()).toMatchObject([{ name: 'Zzunknown', times_seen: 2, status: 'pending', ingredient: null }]);
  ctx.deps.recognizer = mockRecognizer;
  await post(analyze, { scan_id: await upload() });
  expect(await missing()).toHaveLength(1);
});

test('a brand with its ingredient in brackets matches only when the two agree', async () => {
  await ctx.pg.exec(`insert into medicines (brand_name, generic_name, strength, source, is_demo) values
    ('Zztoujo', 'Insulin Zzglargine', '300', 'test', true), ('Zzerli', 'Zzempagli', '10mg', 'test', true),
    ('Zzerlina', 'Zzempagli + Zzlinagli', '10mg', 'test', true), ('Zzother', 'Zzempagli', '10mg', 'test', true)`);
  const names = ['Zztoujo (Zzglargine)', 'Insulin Zzglargine (Zztoujo)', 'Zztoujo (Zzempagli)', 'Zzerlina (Zzempagli)', 'Zzempagli (Zzerlu)', 'Zztoujo (300)'];
  const ms = (await scanNames(...names.map((n) => [n, 'recognized'] as [string, 'recognized']))).medicines;
  expect(ms.map((m) => [m.match.status, m.match.matched_brand])).toEqual([
    ['exact', 'Zztoujo'], ['exact', 'Zztoujo'], ['possible', null], ['possible', null], ['possible', null], ['possible', null]]);
  expect(ms[0]!.match.known_strengths).toEqual(['300']);
  expect(ms[2]!.match.candidates[0]!.brand_name).toBe('Zztoujo');
  expect(ms[4]!.match.candidates[0]!.brand_name).toBe('Zzerli');
  // Only the brand nobody has listed goes to review.
  expect((await missing()).filter((r) => r.name.includes('(')).map((r) => r.name)).toEqual(['Zzempagli (Zzerlu)']);
  expect((await scanNames(['Zztoujo (Zzglargine)', 'unclear'])).medicines[0]!.match.status).toBe('possible');
  await ctx.pg.exec(`delete from medicines where source = 'test'; delete from missing_medicines where name like '%(%'`);
});

test('every listed name gets a search link that symbols cannot break', async () => {
  const { rows } = await ctx.pg.query<any>(`insert into missing_medicines (name) values ('Zz-Plus C&D "50%" #1') returning search_link`);
  expect(new URL(rows[0].search_link).searchParams.get('q')).toBe('"Zz-Plus C D 50 1" medicine ingredient Pakistan');
  await ctx.pg.exec(`delete from missing_medicines where name like 'Zz-Plus%'`);
});

test('approval needs an ingredient and a source, then the next scan matches', async () => {
  const set = (sql: string) => ctx.pg.query(`update missing_medicines set ${sql} where name = 'Zzunknown'`);
  await expect(set(`status = 'approved'`)).rejects.toThrow(/Fill in ingredient/);
  await expect(set(`status = 'approved', ingredient = 'Testol'`)).rejects.toThrow(/Fill in source_link/);
  await set(`status = 'approved', ingredient = 'Testol', source_link = 'https://example.test/z'`);
  const [m] = (await scanNames(['Zzunknown', 'recognized'])).medicines;
  expect(m!.match).toMatchObject({ status: 'exact', matched_brand: 'Zzunknown', generic_name: 'Testol' });
  await set(`ingredient = 'Fixedol'`);
  expect((await ctx.pg.query(`select generic_name from medicines where brand_name = 'Zzunknown'`)).rows).toEqual([{ generic_name: 'Fixedol' }]);
  await set(`status = 'rejected'`);
  expect((await ctx.pg.query(`select 1 from medicines where brand_name = 'Zzunknown'`)).rows).toEqual([]);
  await scanNames(['Zzunknown', 'recognized']);
  expect(await missing()).toMatchObject([{ status: 'rejected' }]);
});

test('cleanup drops names seen once and never reviewed, and a failed save does not fail the scan', async () => {
  await ctx.pg.exec(`insert into missing_medicines (name, times_seen, last_seen) values
    ('Old once', 1, now() - interval '31 days'), ('Old twice', 2, now() - interval '31 days'), ('New once', 1, now())`);
  await get(purge, '', { authorization: 'Bearer test-secret-123456' });
  expect((await missing()).map((r) => r.name)).toEqual(['New once', 'Old twice', 'Zzunknown']);
  await ctx.pg.exec('alter function record_missing_medicines rename to gone');
  expect((await scanNames(['Zzother', 'recognized'])).medicines).toHaveLength(1);
  await ctx.pg.exec('alter function gone rename to record_missing_medicines');
});
