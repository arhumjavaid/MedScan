import { useSyncExternalStore } from 'react';
import type { Photo } from '@/types';
import { deleteFile } from '@/utils/files';

// The photo being worked on, between capture and result. Kept out of route params so its path
// never appears in navigation state.
let photo: Photo | null = null;
const listeners = new Set<() => void>();
/** Replacing or clearing the working photo also deletes its file, so originals never pile up. */
export const setPhoto = (p: Photo | null) => {
  const old = photo;
  photo = p;
  listeners.forEach((l) => l());
  if (old && old.uri !== p?.uri) deleteFile(old.uri);
};
export const getPhoto = () => photo;
export const usePhoto = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => photo);
