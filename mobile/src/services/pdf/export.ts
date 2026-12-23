import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as history from '@/features/history/storage';
import type { Prescription } from '@/types';
import { deleteFile } from '@/utils/files';
import { buildPdfHtml } from './html';

async function photoDataUri(p: Prescription): Promise<string | null> {
  if (p.photoUri?.startsWith('file:')) return `data:image/jpeg;base64,${await new File(p.photoUri).base64()}`;
  return p.photoUri ?? (p.saved ? history.loadPhoto(p.id) : null);
}

async function createPdf(p: Prescription, includePhoto: boolean): Promise<File> {
  // iOS ignores the CSS @page margin and Android ignores this option, so both are set.
  const { uri } = await Print.printToFileAsync({ html: buildPdfHtml(p, includePhoto ? await photoDataUri(p) : null), width: 595, height: 842, margins: { top: 40, right: 40, bottom: 40, left: 40 } });
  const dir = new Directory(Paths.cache, 'exports');
  if (!dir.exists) dir.create({ intermediates: true });
  const file = new File(dir, `MediScan ${p.scannedAt.slice(0, 10)} ${p.id.slice(0, 4)}.pdf`);
  const printed = new File(uri);
  await printed.move(file, { overwrite: true });
  return file;
}

export async function sharePdf(p: Prescription, includePhoto: boolean) {
  const file = await createPdf(p, includePhoto);
  // The receiving app may still be reading after this resolves, so launch cleanup removes the file.
  await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share transcription' });
}

/** Returns false when the user closes the folder picker. */
export async function downloadPdf(p: Prescription, includePhoto: boolean): Promise<boolean> {
  let folder: Directory;
  try { folder = await Directory.pickDirectoryAsync(); } catch { return false; }
  const file = await createPdf(p, includePhoto);
  try {
    const target = folder.createFile(file.name, 'application/pdf');
    await target.write(await file.bytes());
    return true;
  } finally {
    deleteFile(file.uri);
  }
}
