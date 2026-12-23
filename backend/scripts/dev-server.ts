// Local stand-in for Vercel: same handlers, no account needed. Not used in production.
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { getDeps, setDeps } from '../src/deps.js';
import { MAX_IMAGE_BYTES } from '../src/config.js';
import { localDeps } from './local-deps.js';

const port = Number(process.env.PORT ?? 3000);
const lan = Object.values(networkInterfaces()).flat().find((n) => n?.family === 'IPv4' && !n.internal)?.address ?? 'localhost';
const useSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

let files = new Map<string, Uint8Array>();
if (!useSupabase) {
  const local = await localDeps(`http://${lan}:${port}`);
  files = local.files;
  setDeps(local.deps);
}
const routes = new Set(['health', 'scans/create-upload', 'scans/analyze', 'scans/status', 'medicines/search', 'maintenance/purge']);

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${lan}:${port}`);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size <= MAX_IMAGE_BYTES) chunks.push(c); }
  const body = Buffer.concat(chunks);

  const upload = url.pathname.match(/^\/local-upload\/(incoming\/[0-9a-f-]{36})$/);
  if (upload && req.method === 'PUT' && !useSupabase) {
    if (size > MAX_IMAGE_BYTES) return void res.writeHead(413).end();
    files.set(upload[1]!, new Uint8Array(body));
    return void res.writeHead(200).end('{}');
  }
  const name = url.pathname.replace(/^\/api\//, '');
  const mod = routes.has(name) ? await import(`../api/${name}.ts`) : null;
  const fn = mod?.[req.method ?? 'GET'];
  if (!fn) return void res.writeHead(mod ? 405 : 404).end();
  const headers = new Headers({ 'x-real-ip': req.socket.remoteAddress ?? 'local' });
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string' && k !== 'x-real-ip') headers.set(k, v);
  const out: Response = await fn(new Request(url, { method: req.method, headers, body: body.length ? body : undefined }));
  res.writeHead(out.status, Object.fromEntries(out.headers)).end(Buffer.from(await out.arrayBuffer()));
}).listen(port, () => {
  console.log(`MediScan API on http://${lan}:${port}`);
  console.log(`  database:   ${useSupabase ? 'Supabase' : 'embedded, reset on restart'}`);
  console.log(`  recognition: ${getDeps().recognizer.name}${getDeps().recognizer.isDemo ? ' (DEMO: results are a fixed sample)' : ''}`);
});
