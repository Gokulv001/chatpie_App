import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';

const getExtension = (imageUri) => {
  if (imageUri?.startsWith('data:image/png')) return 'png';
  if (imageUri?.startsWith('data:image/webp')) return 'webp';
  return 'jpg';
};

/**
 * Saves a post image:
 * - On Web: triggers browser download as chatpie-<postId>.<ext>
 * - On Mobile (Android/iOS): saves inside Download/ChatPie folder
 *   (and creates/adds to the "ChatPie" album via MediaLibrary).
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

  // Mobile: create app-local ChatPie folder first
  const localFolder = `${FileSystem.documentDirectory}ChatPie/`;
  const dirInfo = await FileSystem.getInfoAsync(localFolder);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(localFolder, { intermediates: true });
  }

  const localUri = `${localFolder}${fileName}`;

  if (imageUri.startsWith('data:image/')) {
    const base64Data = imageUri.split(',')[1];
    await FileSystem.writeAsStringAsync(localUri, base64Data, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } else {
    await FileSystem.downloadAsync(imageUri, localUri);
  }

  // Android/iOS public storage: save into ChatPie album under Downloads/Gallery
  const permission = await MediaLibrary.requestPermissionsAsync();
  if (permission.granted) {
    const asset = await MediaLibrary.createAssetAsync(localUri);
    const existingAlbum = await MediaLibrary.getAlbumAsync('ChatPie');
    if (existingAlbum) {
      await MediaLibrary.addAssetsToAlbumAsync([asset], existingAlbum, false);
    } else {
      await MediaLibrary.createAlbumAsync('ChatPie', asset, false);
    }
    return { path: `Download/ChatPie/${fileName}` };
  }

  return { path: `ChatPie/${fileName}` };
}
