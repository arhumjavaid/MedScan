import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import type { Prescription } from '@/types';

// Saved prescriptions are AES-256-GCM files. The key lives in the Keychain / Keystore, so the
// files are useless without this phone.
const KEY_NAME = 'mediscan.history.key';
const dir = () => new Directory(Paths.document, 'history');
const recordFile = (id: string) => new File(dir(), `${id}.rx`);
const photoFile = (id: string) => new File(dir(), `${id}.photo`);

let keyPromise: Promise<AESEncryptionKey> | null = null;
function getKey(): Promise<AESEncryptionKey> {
  return (keyPromise ??= (async () => {
    const stored = await SecureStore.getItemAsync(KEY_NAME);
    if (stored) return (await AESEncryptionKey.import(stored, 'base64')) as AESEncryptionKey;
    const key = (await AESEncryptionKey.generate()) as AESEncryptionKey;
    await SecureStore.setItemAsync(KEY_NAME, await key.encoded('base64'), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return key;
  })().catch((e) => { keyPromise = null; throw e; }));
}

async function writeEncrypted(file: File, data: Uint8Array) {
  const sealed = await aesEncryptAsync(data, await getKey());
  const bytes = await sealed.combined();
  if (!dir().exists) dir().create({ intermediates: true });
  // Write beside the target, then swap, so a crash mid-write cannot damage an existing record.
  const temp = new File(dir(), `${file.name}.tmp`);
  if (temp.exists) temp.delete();
  temp.create();
  await temp.write(bytes);
  await temp.move(file, { overwrite: true });
}

async function readEncrypted(file: File): Promise<Uint8Array> {
  return aesDecryptAsync(AESSealedData.fromCombined(await file.bytes()), await getKey());
}

export async function saveRecord(p: Prescription) {
  const { photoUri: _, ...record } = p;
  await writeEncrypted(recordFile(p.id), new TextEncoder().encode(JSON.stringify(record)));
}

export async function save(p: Prescription, photoUri: string | null) {
  if (photoUri) await writeEncrypted(photoFile(p.id), await new File(photoUri).bytes());
  await saveRecord(p);
}

export async function loadAll(): Promise<{ items: Prescription[]; unreadable: number }> {
  if (!dir().exists) return { items: [], unreadable: 0 };
  const files = dir().list().filter((f): f is File => f instanceof File && f.name.endsWith('.rx'));
  const loaded = await Promise.all(files.map(async (f) => {
    try {
      const record = JSON.parse(new TextDecoder().decode(await readEncrypted(f))) as Omit<Prescription, 'photoUri'>;
      return { ...record, photoUri: null };
    } catch {
      return null;
    }
  }));
  const items = loaded.filter((x) => x !== null);
  return { items, unreadable: loaded.length - items.length };
}

/** Returned as a data URI so the decrypted photo never touches the disk. */
export async function loadPhoto(id: string): Promise<string | null> {
  const file = photoFile(id);
  if (!file.exists) return null;
  const base64 = await aesDecryptAsync(AESSealedData.fromCombined(await file.bytes()), await getKey(), { output: 'base64' });
  return `data:image/jpeg;base64,${base64}`;
}

export function remove(id: string) {
  for (const f of [recordFile(id), photoFile(id)]) if (f.exists) f.delete();
}

/** Destroys the key as well, so nothing recoverable is left behind. */
export async function clear() {
  if (dir().exists) dir().delete();
  await SecureStore.deleteItemAsync(KEY_NAME);
  keyPromise = null;
}
