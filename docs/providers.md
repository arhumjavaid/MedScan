# Choosing an AI provider

Checked against official documentation on 22 December 2026. Re-check before launch.

| | Gemini API | Groq | Google Cloud Vision |
|---|---|---|---|
| Model | `gemini-3.6-flash` (default here) | `qwen/qwen3.8-27b` | `DOCUMENT_TEXT_DETECTION` |
| Input and output per 1M tokens | $0.75 and $3.75, doubling on 1 January 2027 | $0.80 and $4.00 | $1.50 per 1,000 images after the first 1,000 a month |
| Structured JSON | Yes | Yes, strict | No. Text only, so a second AI call is needed |
| Model status | Stable | **Preview** | Stable |
| Retention | Paid: not used for training, logged briefly for abuse checks. Free: used to improve products, may be read by people | Not kept by default; up to 30 days for troubleshooting. Zero Data Retention can be switched on | Not checked |
| In this repo | Implemented | Implemented | Not implemented |

## Blocking issue for real prescriptions

**The Gemini API terms prohibit use in clinical practice and for medical advice, and apps likely to be used by under-18s.** They also say not to send sensitive or personal information on the free tier. A patient transcription tool, and even more so a pharmacy product, may fall inside that ban.

Groq publishes a [HIPAA Business Associate Addendum](https://console.groq.com/docs/legal/customer-business-associate-addendum), but section 1.1 excludes preview models and anything used free of charge. Its vision model, `qwen/qwen3.8-27b`, is a preview, so photos sent to it are not covered.

Google Cloud Vision is on [Google Cloud's HIPAA list](https://docs.cloud.google.com/docs/security/compliance/hipaa), once the agreement is accepted. It returns plain text only, so a covered text model must still structure the result. HIPAA is US law; check the rules where the app will be used.

So neither built-in provider is cleared for real patient prescriptions. Until a lawyer or the provider confirms in writing, use synthetic or properly consented samples only. Vertex AI and other enterprise services with health-data agreements have not been researched here.

## What has been tested

Both adapters pass tests against recorded response shapes. **Neither has been run against the live service**, because no keys were available. The documentation did not fully confirm Gemini's `responseJsonSchema` field, so check that first if Gemini returns a 400.

## Add a provider

Implement `Recognizer` (`backend/src/services/recognition/types.ts`), add one line to `recognition/index.ts` and one name to `RECOGNITION_PROVIDER` in `config.ts`. Nothing else changes.
