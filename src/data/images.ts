import { copyFile, mkdir, BaseDirectory, exists } from '@tauri-apps/plugin-fs';
import { appDataDir, join } from '@tauri-apps/api/path';
import { convertFileSrc } from '@tauri-apps/api/core';
import { newId } from '../store/ids';

export async function importImage(sourcePath: string): Promise<string> {
  if (!(await exists('images', { baseDir: BaseDirectory.AppData }))) {
    await mkdir('images', { baseDir: BaseDirectory.AppData, recursive: true });
  }
  const ext = sourcePath.split('.').pop() ?? 'png';
  const rel = `images/${newId('img')}.${ext}`;
  await copyFile(sourcePath, rel, { toPathBaseDir: BaseDirectory.AppData });
  const abs = await join(await appDataDir(), rel);
  return convertFileSrc(abs);
}
