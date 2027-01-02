import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';

const getExtension = (imageUri) => {
  if (imageUri?.startsWith('data:image/png')) return 'png';
  if (imageUri?.startsWith('data:image/webp')) return 'webp';
  return 'jpg';
};

/**
 * Saves a post image:
 * - On Web: triggers browser download as chatpie-<postId>.<ext>
 * - On Mobile (Android/iOS): uses expo-file-system/legacy (SDK 58 compatible)
 *   and saves directly into the "ChatPie" album in the device Gallery / Downloads.
 */
export async function downloadPostImage(post) {
  const imageUri = post?.image;
  const postId = post?.postId || post?.id || Date.now();
  if (!imageUri) {
    throw new Error('No image available to download.');
  }

  const ext = getExtension(imageUri);
  const fileName = `chatpie-${postId}.${ext}`;

  // Web browser download
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = imageUri;
    link.download = fileName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { path: `Downloads/ChatPie/${fileName}` };
  }

  // Mobile: use cacheDirectory/documentDirectory via expo-file-system/legacy
  const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error('Device storage is unavailable.');
  }

  const localFolder = `${baseDir}ChatPie/`;
  const dirInfo = await FileSystem.getInfoAsync(localFolder);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(localFolder, { intermediates: true });
  }

  const localUri = `${localFolder}${fileName}`;

  if (imageUri.startsWith('data:image/')) {
    const commaIdx = imageUri.indexOf(',');
    const base64Data = commaIdx >= 0 ? imageUri.slice(commaIdx + 1) : imageUri;
    await FileSystem.writeAsStringAsync(localUri, base64Data, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } else {
    const dl = await FileSystem.downloadAsync(imageUri, localUri);
    if (!dl?.uri) {
      throw new Error('Download failed. Please try again.');
    }
  }

  // Request write-only media permission (works cleanly on Android 13/14/15+)
  const permission = await MediaLibrary.requestPermissionsAsync(true);
  if (!permission.granted) {
    throw new Error('Storage permission denied. Allow Photos access in Settings.');
  }

  try {
    const asset = await MediaLibrary.createAssetAsync(localUri);
    const existingAlbum = await MediaLibrary.getAlbumAsync('ChatPie');
    if (existingAlbum) {
      await MediaLibrary.addAssetsToAlbumAsync([asset], existingAlbum, false);
    } else {
      await MediaLibrary.createAlbumAsync('ChatPie', asset, false);
    }
  } catch {
    // Fallback for stricter Android scoped storage builds
    await MediaLibrary.saveToLibraryAsync(localUri);
  }

  return { path: `Pictures/ChatPie/${fileName}` };
}
