import * as FileSystem from 'expo-file-system';

/**
 * The camera/picker returns a path in a cache folder the OS may clear.
 * Copy it into the app's document directory so it survives restarts.
 */
export async function persistPhoto(uri: string): Promise<string> {
  const dir = `${FileSystem.documentDirectory}photos/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const dest = `${dir}${Date.now()}.jpg`;
  await FileSystem.copyAsync({ from: uri, to: dest });
  return dest;
}
