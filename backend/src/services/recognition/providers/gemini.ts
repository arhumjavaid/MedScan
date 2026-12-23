import { callProvider } from '../http-provider.js';
import { extractionJsonSchema, PROMPT } from '../extraction.js';
import type { Recognizer } from '../types.js';

export const geminiRecognizer = (apiKey: string, model: string): Recognizer => ({
  name: `gemini/${model}`,
  isDemo: false,
  recognize: (image) => callProvider(
    'gemini',
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { 'x-goog-api-key': apiKey },
    {
      systemInstruction: { parts: [{ text: PROMPT }] },
      contents: [{
        role: 'user',
        parts: [
          { inlineData: { mimeType: image.contentType, data: Buffer.from(image.bytes).toString('base64') } },
          { text: 'Transcribe this prescription.' },
        ],
      }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json', responseJsonSchema: extractionJsonSchema },
    },
    (r) => r.candidates?.[0]?.content?.parts?.filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join(''),
  ),
});
