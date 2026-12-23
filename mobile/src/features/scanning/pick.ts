import * as ImagePicker from 'expo-image-picker';
import { setPhoto } from './session';

/** Opens the system photo picker, which needs no library permission. */
export async function pickFromGallery(): Promise<boolean> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  const asset = res.assets?.[0];
  if (!asset) return false;
  setPhoto({ uri: asset.uri, width: asset.width, height: asset.height });
  return true;
}
