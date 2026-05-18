import { Injectable } from '@angular/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

@Injectable({ providedIn: 'root' })
export class FilesystemService {
  async readJson<T>(filename: string): Promise<T | null> {
    try {
      const result = await Filesystem.readFile({
        path: filename,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      return JSON.parse(result.data as string) as T;
    } catch {
      return null;
    }
  }

  async writeJson<T>(filename: string, data: T): Promise<void> {
    await Filesystem.writeFile({
      path: filename,
      data: JSON.stringify(data),
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  }

  async exists(filename: string): Promise<boolean> {
    try {
      await Filesystem.stat({ path: filename, directory: Directory.Data });
      return true;
    } catch {
      return false;
    }
  }
}
