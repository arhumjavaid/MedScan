import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat, type ImageManipulatorContext } from 'expo-image-manipulator';
import type { Photo } from '@/types';

const MAX_EDGE = 2000; // enough to keep fine pen strokes at A5 size while staying near 1 MB

async function render(uri: string, edit: (c: ImageManipulatorContext) => void, compress: number, base64 = false) {
  const context = ImageManipulator.manipulate(uri);
  edit(context);
  const image = await context.renderAsync();
  return image.saveAsync({ format: SaveFormat.JPEG, compress, base64 });
}

const fit = (p: Photo, edge: number) =>
  p.width >= p.height ? { width: Math.min(edge, p.width), height: null } : { width: null, height: Math.min(edge, p.height) };

export const rotatePhoto = (p: Photo): Promise<Photo> => render(p.uri, (c) => c.rotate(90), 0.95);

export interface CropRect { originX: number; originY: number; width: number; height: number }
export const cropPhoto = (p: Photo, rect: CropRect): Promise<Photo> => render(p.uri, (c) => c.crop(rect), 0.95);

/** Shrinks for upload. Re-encoding also strips location and other EXIF data. */
export async function prepareForUpload(p: Photo): Promise<Photo & { size: number }> {
  const out = await render(p.uri, (c) => c.resize(fit(p, MAX_EDGE)), 0.82);
  return { ...out, size: new File(out.uri).size };
}

export async function makeThumbnail(uri: string): Promise<string> {
  const out = await render(uri, (c) => c.resize({ width: 160, height: null }), 0.6, true);
  new File(out.uri).delete();
  return `data:image/jpeg;base64,${out.base64}`;
}

export type QualityIssue = 'small' | 'blurry';

/** Pure so it can be calibrated and tested without a device. */
export function judgeQuality(shortEdge: number, bytesPerPixel: number): QualityIssue | null {
  if (shortEdge < 600) return 'small';
  // ponytail: JPEG size at a fixed scale stands in for sharpness. Blank, dark and blurred photos
  // compress far smaller than legible handwriting. Swap for a native Laplacian if it misfires.
  if (bytesPerPixel < 0.045) return 'blurry';
  return null;
}

export async function checkQuality(p: Photo): Promise<QualityIssue | null> {
  const probe = await render(p.uri, (c) => c.resize(fit(p, 1000)), 0.8);
  const file = new File(probe.uri);
  const density = file.size / (probe.width * probe.height);
  file.delete();
  return judgeQuality(Math.min(p.width, p.height), density);
}
