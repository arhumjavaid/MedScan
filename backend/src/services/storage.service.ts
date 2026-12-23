import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from '../errors.js';

export const BUCKET = 'prescription-uploads';

export interface TempStorage {
  createUploadUrl(path: string): Promise<string>;
  read(path: string): Promise<Uint8Array | null>;
  remove(paths: string[]): Promise<void>;
}

export function supabaseStorage(client: SupabaseClient): TempStorage {
  const bucket = () => client.storage.from(BUCKET);
  return {
    async createUploadUrl(path) {
      const { data, error } = await bucket().createSignedUploadUrl(path);
      if (error) throw new ApiError('internal', 'Could not prepare the upload.', `storage sign: ${error.message}`);
      return data.signedUrl;
    },
    async read(path) {
      const { data, error } = await bucket().download(path);
      return error ? null : new Uint8Array(await data.arrayBuffer());
    },
    async remove(paths) {
      if (!paths.length) return;
      const { error } = await bucket().remove(paths);
      if (error) throw new Error(`storage remove: ${error.message}`);
    },
  };
}

/** Trust the bytes, not the declared content type. */
export function sniffImageType(b: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}
