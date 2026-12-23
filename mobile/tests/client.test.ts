import { demoResult } from '@/features/recognition/demo';
import { scanPhoto } from '@/services/api/client';

jest.mock('@/config', () => ({ apiUrl: 'http://host' }));
const mockUpload = jest.fn();
jest.mock('expo-file-system', () => ({ File: class { upload = (...a: unknown[]) => mockUpload(...a); } }));

const photo = { uri: 'file:///p.jpg', size: 1000 };
const json = (body: unknown, status = 200) => ({ ok: status < 300, status, json: async () => body });
const routes = (r: Record<string, () => unknown>) => {
  globalThis.fetch = jest.fn(async (url: string) => r[url.split('/api/')[1]!.split('?')[0]!]!()) as never;
};
const signal = () => new AbortController().signal;
beforeEach(() => mockUpload.mockReset().mockResolvedValue({ status: 200, headers: {}, body: '' }));

test('uploads to the signed address, then analyses', async () => {
  routes({ 'scans/create-upload': () => json({ scan_id: 's1', upload_url: 'http://store/x' }), 'scans/analyze': () => json(demoResult('s1')) });
  const stages: string[] = [];
  await expect(scanPhoto(photo, (s) => stages.push(s), signal())).resolves.toMatchObject({ scan_id: 's1' });
  expect(mockUpload).toHaveBeenCalledWith('http://store/x', expect.objectContaining({ httpMethod: 'PUT', headers: { 'content-type': 'image/jpeg' } }));
  expect(stages).toEqual(['uploading', 'reading', 'finishing']);
});

test('server errors keep their message and code', async () => {
  routes({ 'scans/create-upload': () => json({ error: { code: 'rate_limited', message: 'Wait a while.' } }, 429) });
  await expect(scanPhoto(photo, () => {}, signal())).rejects.toMatchObject({ code: 'rate_limited', message: 'Wait a while.' });
});

test('no connection, a failed upload, junk and cancelling are all distinct', async () => {
  routes({ 'scans/create-upload': () => { throw new TypeError('Network request failed'); } });
  await expect(scanPhoto(photo, () => {}, signal())).rejects.toMatchObject({ code: 'offline' });

  routes({ 'scans/create-upload': () => json({ scan_id: 's', upload_url: 'u' }), 'scans/analyze': () => json({ hello: 1 }) });
  await expect(scanPhoto(photo, () => {}, signal())).rejects.toMatchObject({ code: 'bad_response' });
  mockUpload.mockResolvedValue({ status: 403, headers: {}, body: '' });
  await expect(scanPhoto(photo, () => {}, signal())).rejects.toMatchObject({ code: 'image_missing' });

  const c = new AbortController(); c.abort();
  await expect(scanPhoto(photo, () => {}, c.signal)).rejects.toMatchObject({ code: 'cancelled' });
});
