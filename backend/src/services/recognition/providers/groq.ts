import { callProvider } from '../http-provider.js';
import { extractionJsonSchema, PROMPT } from '../extraction.js';
import type { Recognizer } from '../types.js';

export const groqRecognizer = (apiKey: string, model: string, maxOutputTokens?: number): Recognizer => ({
  name: `groq/${model}`,
  isDemo: false,
  recognize: (image) => callProvider(
    'groq',
    'https://api.groq.com/openai/v1/chat/completions',
    { authorization: `Bearer ${apiKey}` },
    {
      model,
      temperature: 0,
      max_completion_tokens: maxOutputTokens,
      messages: [
        { role: 'system', content: PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Transcribe this prescription.' },
            { type: 'image_url', image_url: { url: `data:${image.contentType};base64,${Buffer.from(image.bytes).toString('base64')}` } },
          ],
        },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'prescription', strict: true, schema: extractionJsonSchema } },
    },
    (r) => r.choices?.[0]?.message?.content,
  ),
});
