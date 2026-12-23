// Measures field-level accuracy of the configured provider against human-verified samples.
//   npm run eval -- [folder]       default: eval/data, holding name.jpg + name.json pairs
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadConfig } from '../src/config.js';
import { createRecognizer } from '../src/services/recognition/index.js';
import { sniffImageType } from '../src/services/storage.service.js';
import { FIELDS, scoreSample, type Outcome, type Truth } from './score.js';

const dir = resolve(process.argv[2] ?? join(import.meta.dirname, 'data'));
const stop = (why: string): never => { console.error(why); process.exit(1); };
const setup = () => { try { return createRecognizer(loadConfig()); } catch { return stop('Set RECOGNITION_PROVIDER to gemini or groq, and its API key, in backend/.env first.'); } };
const recognizer = setup();
if (recognizer.isDemo) stop('The mock provider does not read images, so scoring it means nothing. Set RECOGNITION_PROVIDER to gemini or groq.');

const images = readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const rows: { sample: string; ms: number; error?: string; outcomes: ReturnType<typeof scoreSample> }[] = [];
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let i = next++; i < images.length; i = next++) {
    const sample = images[i]!;
    const truth = JSON.parse(readFileSync(join(dir, sample.replace(/\.\w+$/, '.json')), 'utf8')) as Truth;
    const bytes = new Uint8Array(readFileSync(join(dir, sample)));
    const started = Date.now();
    try {
      const got = await recognizer.recognize({ bytes, contentType: sniffImageType(bytes)! });
      rows.push({ sample, ms: Date.now() - started, outcomes: scoreSample(truth, got) });
    } catch (e) {
      rows.push({ sample, ms: Date.now() - started, error: (e as { code?: string }).code ?? 'error', outcomes: [] });
    }
  }
}));

const all = rows.flatMap((r) => r.outcomes);
const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : 'n/a');
const count = (xs: typeof all, ...o: Outcome[]) => xs.filter((x) => o.includes(x.outcome)).length;
console.log(`${recognizer.name}: ${rows.length} samples, ${rows.filter((r) => r.error).length} failed calls\n`);
console.table(Object.fromEntries(FIELDS.map((f) => {
  const xs = all.filter((x) => x.field === f);
  return [f, { n: xs.length, correct: pct(count(xs, 'correct', 'flagged'), xs.length), 'wrong or invented': pct(count(xs, 'wrong', 'invented'), xs.length), unclear: pct(count(xs, 'abstained'), xs.length), missed: pct(count(xs, 'missed'), xs.length) }];
})));
console.log(`Illegible fields correctly flagged as unclear: ${count(all, 'flagged')}`);
const ms = rows.filter((r) => !r.error).map((r) => r.ms).sort((a, b) => a - b);
console.log(`Latency: median ${ms[Math.floor(ms.length / 2)] ?? 'n/a'} ms, 95th percentile ${ms[Math.floor(ms.length * 0.95)] ?? 'n/a'} ms`);
const out = join(import.meta.dirname, 'results');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, `${recognizer.name.replace(/\W+/g, '-')}-${new Date().toISOString().slice(0, 19).replace(/:/g, '')}.json`), JSON.stringify(rows, null, 1));
