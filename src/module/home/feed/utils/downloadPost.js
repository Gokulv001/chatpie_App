import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';

const DOWNLOAD_DIR_URI_KEY = 'chatpie_download_dir_uri';

const getExtension = (imageUri) => {
  if (imageUri?.startsWith('data:image/png')) return 'png';
  if (imageUri?.startsWith('data:image/webp')) return 'webp';
  return 'jpg';
};

const getMimeType = (ext) => {
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
};

const saveWithMediaLibrary = async (localUri, fileName) => {
  // Request write-only media permission (works cleanly on Android 13/14/15+ & iOS)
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
    return { path: `Pictures/ChatPie/${fileName}` };
  } catch {
    await MediaLibrary.saveToLibraryAsync(localUri);
    return { path: `Pictures/ChatPie/${fileName}` };
  }
};

const saveToAndroidDownloadFolder = async (localUri, fileName, ext) => {
  const SAF = FileSystem.StorageAccessFramework;
  if (!SAF || typeof SAF.createFileAsync !== 'function') {
    return null;
  }

  let directoryUri = await AsyncStorage.getItem(DOWNLOAD_DIR_URI_KEY);

  if (!directoryUri) {
    let initialUri;
    try {
      initialUri = SAF.getUriForDirectoryInRoot?.('Download/ChatPie/Pictures');
    } catch {
      initialUri = undefined;
    }

    const perms = await SAF.requestDirectoryPermissionsAsync(initialUri);
    if (!perms?.granted || !perms?.directoryUri) {
      return null;
    }
    directoryUri = perms.directoryUri;
    await AsyncStorage.setItem(DOWNLOAD_DIR_URI_KEY, directoryUri);
  }

  try {
    const mimeType = getMimeType(ext);
    const baseName = fileName.replace(/\.[^.]+$/, '');
    const targetUri = await SAF.createFileAsync(directoryUri, baseName, mimeType);
    const base64Data = await FileSystem.readAsStringAsync(localUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    await FileSystem.writeAsStringAsync(targetUri, base64Data, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return { path: `Download/ChatPie/Pictures/${fileName}` };
  } catch {
    // Cached folder may have been deleted or permission revoked — clear and allow fallback
    await AsyncStorage.removeItem(DOWNLOAD_DIR_URI_KEY).catch(() => {});
    return null;
  }
};

/**
 * Saves a post or chat image:
 * - On Web: triggers browser download as chatpie-<postId>.<ext>
 * - On Android: saves to Internal storage/Download/ChatPie/Pictures/ via SAF
 *   (remembers folder permission after first pick), falling back to Gallery
 *   album "ChatPie" (Pictures/ChatPie/) via expo-media-library/legacy.
 * - On iOS: saves into the "ChatPie" album in Photos via expo-media-library/legacy.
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

  // Mobile: prepare file inside app cache ChatPie/Pictures/ first
  const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error('Device storage is unavailable.');
  }

  const localFolder = `${baseDir}ChatPie/Pictures/`;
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

  // Android: save to Internal storage/Download/ChatPie/Pictures/
  if (Platform.OS === 'android') {
    const safResult = await saveToAndroidDownloadFolder(localUri, fileName, ext);
    if (safResult) {
      return safResult;
    }
  }

  // iOS or Android fallback (Gallery / Pictures/ChatPie)
  try {
    return await saveWithMediaLibrary(localUri, fileName);
  } catch (err) {
    const msg = String(err?.message || '');
    if (msg.toLowerCase().includes('permission')) {
      throw new Error('Storage permission denied. Allow Photos access in Settings.');
    }
    throw new Error('Could not save image to device storage.');
  }
}
