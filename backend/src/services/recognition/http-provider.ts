import { ApiError } from '../../errors.js';
import { parseAnswer, type Extraction } from './extraction.js';

const TIMEOUT_MS = 40_000;

/** Shared call path. Reports only status codes, since provider bodies can echo prescription text. */
export async function callProvider(
  name: string, url: string, headers: Record<string, string>, body: unknown,
  readText: (response: any) => unknown,
): Promise<Extraction> {
  let json: unknown;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Groq's answer when the output allowance runs out. Trying the same photo again would fail the same way.
    if (res.status === 400 && (await res.text()).includes('max completion tokens')) {
      throw new ApiError('provider_failed', 'There is too much on this photo to read in one go. Photograph the top half and the bottom half separately.', `${name} answer cut off`);
    }
    if (!res.ok) throw new ApiError('provider_failed', 'The reading service is unavailable right now. Try again in a minute.', `${name} http ${res.status}`);
    json = await res.json();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof Error && e.name === 'TimeoutError') {
      throw new ApiError('provider_timeout', 'Reading took too long. Try again, or use a closer, sharper photo.', `${name} timeout`);
    }
    throw new ApiError('provider_failed', 'The reading service could not be reached. Try again in a minute.', `${name} network`);
  }
  try {
    return parseAnswer(JSON.parse(String(readText(json))));
  } catch {
    throw new ApiError('provider_failed', 'The reading service returned an incomplete answer. Try again.', `${name} invalid output`);
  }
}
