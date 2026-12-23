import { useSyncExternalStore } from 'react';
import * as history from '@/features/history/storage';
import type { Edits, Photo, Prescription, ScanResult } from '@/types';
import { deleteFile } from '@/utils/files';
import { makeThumbnail } from '@/features/scanning/image';
import { applyEdits } from './model';

interface State { items: Prescription[]; loaded: boolean; unreadable: number }
let state: State = { items: [], loaded: false, unreadable: 0 };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const put = (p: Prescription) => set({ items: [p, ...state.items.filter((x) => x.id !== p.id)].sort((a, b) => b.scannedAt.localeCompare(a.scannedAt)) });
const find = (id: string) => state.items.find((p) => p.id === id);

export const usePrescriptions = () => useSyncExternalStore(subscribe, () => state);
export const usePrescription = (id: string) => useSyncExternalStore(subscribe, () => find(id));

export async function loadHistory() {
  try {
    const { items, unreadable } = await history.loadAll();
    const unsaved = state.items.filter((p) => !p.saved);
    set({ items: [...unsaved, ...items].sort((a, b) => b.scannedAt.localeCompare(a.scannedAt)), loaded: true, unreadable });
  } catch {
    set({ loaded: true, unreadable: 1 });
  }
}

export function addResult(result: ScanResult, photo: Photo): string {
  put({ id: result.scan_id, scannedAt: new Date().toISOString(), result, edits: {}, photoUri: photo.uri, thumbnail: null, saved: false });
  return result.scan_id;
}

/** Drops an unsaved scan and its photo once the user leaves it. */
export function discardUnsaved(id: string) {
  const p = find(id);
  if (!p || p.saved) return;
  deleteFile(p.photoUri);
  set({ items: state.items.filter((x) => x.id !== id) });
}

export async function savePrescription(id: string, keepPhoto: boolean) {
  const p = find(id);
  if (!p || p.saved) return;
  const thumbnail = keepPhoto && p.photoUri ? await makeThumbnail(p.photoUri) : null;
  const saved: Prescription = { ...p, thumbnail, saved: true };
  await history.save(saved, keepPhoto ? p.photoUri : null);
  put(saved);
}

export async function updateEdits(id: string, draft: Edits) {
  const p = find(id);
  if (!p) return;
  const next = { ...p, edits: applyEdits(p, draft) };
  if (next.saved) await history.saveRecord(next);
  put(next);
}

/** Saved photos stay encrypted on disk and are only decrypted when a prescription is opened. */
export async function openPhoto(id: string) {
  const p = find(id);
  if (!p?.saved || p.photoUri || !p.thumbnail) return;
  const uri = await history.loadPhoto(id);
  const current = find(id);
  if (uri && current) put({ ...current, photoUri: uri });
}

/** On leaving a saved prescription, drops the readable photo. A kept one stays encrypted on disk. */
export function closePhoto(id: string) {
  const p = find(id);
  if (!p?.saved || !p.photoUri) return;
  deleteFile(p.photoUri);
  put({ ...p, photoUri: null });
}

export async function deletePrescription(id: string) {
  const p = find(id);
  history.remove(id);
  deleteFile(p?.photoUri);
  set({ items: state.items.filter((x) => x.id !== id) });
}

export async function clearHistory() {
  await history.clear();
  set({ items: state.items.filter((p) => !p.saved), unreadable: 0 });
}
