import { webcrypto } from 'node:crypto';
import { demoResult } from '@/features/recognition/demo';
import type { Prescription } from '@/types';

// In-memory disk and keychain with real AES-GCM, so the test proves files are actually encrypted.
const mockDisk = new Map<string, Uint8Array>();
const mockKeychain = new Map<string, string>();
const mockCrypto = webcrypto;
jest.mock('expo-file-system', () => {
  const join = (parts: any[]) => parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  class File {
    uri: string; constructor(...p: any[]) { this.uri = join(p); }
    get name() { return this.uri.split('/').pop()!; }
    get exists() { return mockDisk.has(this.uri); }
    create() { mockDisk.set(this.uri, new Uint8Array()); }
    delete() { mockDisk.delete(this.uri); }
    async bytes() { return mockDisk.get(this.uri)!; }
    async write(b: Uint8Array) { mockDisk.set(this.uri, b); }
    async move(f: File) { mockDisk.set(f.uri, mockDisk.get(this.uri)!); mockDisk.delete(this.uri); }
  }
  class Directory {
    uri: string; constructor(...p: any[]) { this.uri = join(p); }
    get exists() { return [...mockDisk.keys()].some((k) => k.startsWith(this.uri)); }
    create() {}
    list() { return [...mockDisk.keys()].filter((k) => k.startsWith(this.uri)).map((k) => new File(k)); }
    delete() { for (const k of [...mockDisk.keys()]) if (k.startsWith(this.uri)) mockDisk.delete(k); }
  }
  return { File, Directory, Paths: { document: 'doc' } };
});
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockKeychain.get(k) ?? null, setItemAsync: async (k: string, v: string) => { mockKeychain.set(k, v); }, deleteItemAsync: async (k: string) => { mockKeychain.delete(k); },
}));
jest.mock('expo-crypto', () => {
  const make = async (raw: Uint8Array) => ({ k: await mockCrypto.subtle.importKey('raw', raw as never, 'AES-GCM', false, ['encrypt', 'decrypt']), encoded: async () => Buffer.from(raw).toString('base64') });
  return {
    AESEncryptionKey: { generate: () => make(mockCrypto.getRandomValues(new Uint8Array(32))), import: (s: string) => make(new Uint8Array(Buffer.from(s, 'base64'))) },
    AESSealedData: { fromCombined: (b: Uint8Array) => b },
    aesEncryptAsync: async (data: Uint8Array, key: any) => {
      const iv = mockCrypto.getRandomValues(new Uint8Array(12));
      const out = new Uint8Array(await mockCrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key.k, new Uint8Array(data) as never));
      return { combined: async () => new Uint8Array([...iv, ...out]) };
    },
    aesDecryptAsync: async (b: Uint8Array, key: any, o?: any) => {
      const out = new Uint8Array(await mockCrypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) as never }, key.k, b.slice(12) as never));
      return o?.output === 'base64' ? Buffer.from(out).toString('base64') : out;
    },
  };
});

import * as history from '@/features/history/storage';

const p: Prescription = { id: 'one', scannedAt: '2026-12-22T10:00:00Z', result: demoResult('one'), edits: { 0: { strength: '1 g' } }, photoUri: 'cache/p.jpg', thumbnail: null, saved: true };

test('saves encrypted, reads back, deletes and clears', async () => {
  mockDisk.set('cache/p.jpg', new Uint8Array([1, 2, 3]));
  await history.save(p, p.photoUri);
  await history.save({ ...p, id: 'two' }, null);
  const raw = Buffer.concat([...mockDisk.entries()].filter(([k]) => k.startsWith('doc')).map(([, v]) => v)).toString('latin1');
  expect(raw).not.toContain('Samplol');

  const { items } = await history.loadAll();
  expect(items.map((i) => i.id).sort()).toEqual(['one', 'two']);
  expect(items.find((i) => i.id === 'one')).toEqual({ ...p, photoUri: null });
  expect(await history.loadPhoto('one')).toBe('data:image/jpeg;base64,AQID');
  expect(await history.loadPhoto('two')).toBeNull();

  history.remove('one');
  expect((await history.loadAll()).items).toHaveLength(1);
  mockDisk.set('doc/history/two.rx', new Uint8Array(40));
  expect(await history.loadAll()).toEqual({ items: [], unreadable: 1 });

  await history.clear();
  expect(mockKeychain.size).toBe(0);
  expect([...mockDisk.keys()]).toEqual(['cache/p.jpg']);
});
