import { File } from 'expo-file-system';
import type { ApiErrorCode, CreateUploadRequest, CreateUploadResponse, ScanResult, ScanStage, ScanStatusResponse } from '@/types';
import { apiUrl } from '@/config';
import { parseScanResult } from './parse';

export class ScanError extends Error {
  constructor(readonly code: ApiErrorCode | 'offline' | 'cancelled' | 'bad_response', message: string) { super(message); }
}

const OFFLINE = 'MediScan could not connect. Check your internet connection, then try again.';

/** Runs work under both the caller's cancel signal and a time limit. */
async function limited<T>(signal: AbortSignal, ms: number, work: (s: AbortSignal) => Promise<T>): Promise<T> {
  const c = new AbortController();
  const stop = () => c.abort();
  if (signal.aborted) throw new ScanError('cancelled', 'Cancelled.');
  signal.addEventListener('abort', stop);
  const timer = setTimeout(stop, ms);
  try {
    return await work(c.signal);
  } catch (e) {
    if (signal.aborted) throw new ScanError('cancelled', 'Cancelled.');
    if (e instanceof ScanError) throw e;
    if (c.signal.aborted) throw new ScanError('provider_timeout', 'This is taking too long. Check your connection, then try again.');
    throw new ScanError('offline', OFFLINE);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

async function request<T>(path: string, signal: AbortSignal, ms: number, body?: unknown): Promise<T> {
  return limited(signal, ms, async (s) => {
    const res = await fetch(`${apiUrl}/api/${path}`, {
      method: body ? 'POST' : 'GET', signal: s,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => null);
    if (s.aborted) throw new Error('aborted');
    if (!res.ok) throw new ScanError(json?.error?.code ?? 'internal', json?.error?.message ?? 'The scanning service had a problem. Try again.');
    if (!json) throw new ScanError('bad_response', 'The scanning service sent an answer MediScan could not read. Try again.');
    return json as T;
  });
}

export async function scanPhoto(
  photo: { uri: string; size: number }, onStage: (s: 'uploading' | ScanStage) => void, signal: AbortSignal,
): Promise<ScanResult> {
  onStage('uploading');
  const upload: CreateUploadRequest = { content_type: 'image/jpeg', size_bytes: photo.size };
  const { scan_id, upload_url } = await request<CreateUploadResponse>('scans/create-upload', signal, 15_000, upload);
  await limited(signal, 60_000, async (s) => {
    const res = await new File(photo.uri).upload(upload_url, { httpMethod: 'PUT', headers: { 'content-type': 'image/jpeg' }, signal: s });
    if (res.status < 200 || res.status > 299) throw new ScanError('image_missing', 'The photo did not upload. Try again.');
  });

  onStage('reading');
  // The server records its real stage; polling it is how the screen knows what is happening.
  let done = false;
  const poll = setInterval(async () => {
    const s = await request<ScanStatusResponse>(`scans/status?scan_id=${scan_id}`, signal, 5_000).catch(() => null);
    if (s && !done && (s.stage === 'matching' || s.stage === 'finishing')) onStage(s.stage);
  }, 1200);
  try {
    const raw = await request<unknown>('scans/analyze', signal, 75_000, { scan_id });
    done = true;
    onStage('finishing');
    try { return parseScanResult(raw); }
    catch { throw new ScanError('bad_response', 'The scanning service sent an answer MediScan could not read. Try again.'); }
  } finally {
    done = true;
    clearInterval(poll);
  }
}
