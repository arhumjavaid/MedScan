import { randomUUID } from 'expo-crypto';
import { isDemoMode } from '@/config';
import { prepareForUpload } from '@/features/scanning/image';
import { ScanError, scanPhoto } from '@/services/api/client';
import type { Photo, ScanResult } from '@/types';
import { deleteFile } from '@/utils/files';
import { demoResult } from './demo';

export const STAGES = ['preparing', 'uploading', 'reading', 'matching', 'finishing'] as const;
export type Stage = (typeof STAGES)[number];

export async function recognize(photo: Photo, onStage: (s: Stage) => void, signal: AbortSignal): Promise<{ result: ScanResult; photo: Photo }> {
  onStage('preparing');
  const prepared = await prepareForUpload(photo).catch(() => {
    throw new ScanError('image_invalid', 'This photo could not be opened. Take a new one or choose another.');
  });
  if (signal.aborted) throw new ScanError('cancelled', 'Cancelled.');
  if (isDemoMode) return { result: demoResult(randomUUID()), photo: prepared };
  const result = await scanPhoto(prepared, (s) => { if ((STAGES as readonly string[]).includes(s)) onStage(s as Stage); }, signal)
    .catch((e) => { deleteFile(prepared.uri); throw e; });
  // Only a readable result keeps its photo, for comparing against the transcription.
  if (signal.aborted || result.status === 'not_a_prescription' || result.status === 'unreadable') deleteFile(prepared.uri);
  return { result, photo: prepared };
}
