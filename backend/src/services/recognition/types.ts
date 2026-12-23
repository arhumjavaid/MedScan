import type { Extraction } from './extraction.js';

export interface PrescriptionImage { bytes: Uint8Array; contentType: 'image/jpeg' | 'image/png' | 'image/webp' }

/** One image in, one structured transcription out. Providers do not see the medicine catalogue. */
export interface Recognizer {
  readonly name: string;
  readonly isDemo: boolean;
  recognize(image: PrescriptionImage): Promise<Extraction>;
}
