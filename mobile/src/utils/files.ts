import { Directory, File, Paths } from 'expo-file-system';

export function deleteFile(uri: string | null | undefined) {
  if (!uri?.startsWith('file:')) return;
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* already gone */ }
}

/** Camera, picker, crop and PDF output all land in the cache. Clear leftovers at launch. */
export function clearWorkingFiles() {
  for (const name of ['Camera', 'ImagePicker', 'ImageManipulator', 'Print', 'exports']) {
    try { const d = new Directory(Paths.cache, name); if (d.exists) d.delete(); } catch { /* in use */ }
  }
}
