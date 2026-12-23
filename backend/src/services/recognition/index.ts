import type { Config } from '../../config.js';
import { ApiError } from '../../errors.js';
import { geminiRecognizer } from './providers/gemini.js';
import { groqRecognizer } from './providers/groq.js';
import { mockRecognizer } from './providers/mock.js';
import type { Recognizer } from './types.js';

/** The mock is only ever used when asked for by name. A missing key is an error, not a silent demo. */
export function createRecognizer(c: Config): Recognizer {
  if (c.RECOGNITION_PROVIDER === 'mock') return mockRecognizer;
  if (c.RECOGNITION_PROVIDER === 'gemini' && c.GEMINI_API_KEY) return geminiRecognizer(c.GEMINI_API_KEY, c.GEMINI_MODEL);
  if (c.RECOGNITION_PROVIDER === 'groq' && c.GROQ_API_KEY) return groqRecognizer(c.GROQ_API_KEY, c.GROQ_MODEL, c.GROQ_MAX_OUTPUT_TOKENS);
  throw new ApiError('not_configured', 'The scanning service is not set up yet.', `provider ${c.RECOGNITION_PROVIDER ?? 'unset'} has no key`);
}
