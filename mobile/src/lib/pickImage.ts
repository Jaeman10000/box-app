// expo-image-picker 래퍼. 결과를 평가 엔진이 바로 쓰는 ImageAsset 으로 정규화.
import * as ImagePicker from 'expo-image-picker';
import type { ImageAsset } from './store';

function toAsset(asset: ImagePicker.ImagePickerAsset): ImageAsset | null {
  if (!asset.base64) return null;
  const mediaType =
    asset.mimeType && asset.mimeType.startsWith('image/')
      ? asset.mimeType
      : asset.uri.toLowerCase().endsWith('.png')
        ? 'image/png'
        : 'image/jpeg';
  return { uri: asset.uri, base64: asset.base64, mediaType };
}

const PICK_OPTS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.5, // 비전 평가엔 충분 + base64 용량 절감
  base64: true,
};

export async function pickFromLibrary(): Promise<ImageAsset | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('사진 접근 권한이 필요해요.');
  const res = await ImagePicker.launchImageLibraryAsync(PICK_OPTS);
  if (res.canceled || !res.assets?.[0]) return null;
  return toAsset(res.assets[0]);
}

export async function pickFromCamera(): Promise<ImageAsset | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('카메라 권한이 필요해요.');
  const res = await ImagePicker.launchCameraAsync(PICK_OPTS);
  if (res.canceled || !res.assets?.[0]) return null;
  return toAsset(res.assets[0]);
}
