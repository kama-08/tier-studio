import { open, save } from '@tauri-apps/plugin-dialog';
import { readFile, writeFile } from '@tauri-apps/plugin-fs';
import type { FileService } from './types';
import { translate } from '@/app/language';

export const desktopFiles: FileService = {
  async openProject() {
    const path = await open({
      multiple: false,
      filters: [{ name: translate('Tier Studio project'), extensions: ['tier'] }],
    });
    if (!path) return null;
    return { name: path.split(/[\\/]/).at(-1) ?? 'project.tier', bytes: await readFile(path) };
  },
  async saveFile(name, bytes, kind) {
    const path = await save({
      defaultPath: name,
      filters: [
        {
          name: kind === 'image' ? translate('PNG image') : translate('Tier Studio project'),
          extensions: [kind === 'image' ? 'png' : 'tier'],
        },
      ],
    });
    if (!path) return false;
    await writeFile(path, bytes);
    return true;
  },
};
