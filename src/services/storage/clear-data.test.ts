import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSampleProject } from '@/core/project';
import { TierDatabase } from './database';
import { ProjectRepository } from './project-repository';
import { clearAllSavedData, clearAppLocalStorage } from './clear-data';

const databases: TierDatabase[] = [];

afterEach(async () => {
  await Promise.all(databases.splice(0).map((database) => database.delete()));
});

function createRepository() {
  const database = new TierDatabase(`test-clear-${crypto.randomUUID()}`);
  databases.push(database);
  return new ProjectRepository(database);
}

function createMemoryStorage(initial: Record<string, string>): Storage {
  const store = new Map(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('clearAllSavedData', () => {
  it('deletes all Tier Studio persistence while preserving unrelated origin keys', async () => {
    const repository = createRepository();
    const project = createSampleProject();
    await repository.importProject(project, [
      {
        id: 'img-1',
        projectId: project.id,
        name: 'Photo',
        mime: 'image/png',
        blob: new Blob(['pixels']),
      },
    ]);

    const storage = createMemoryStorage({
      'tier-studio.theme.v1': 'dark',
      'tier-studio.sidebar.v1': 'hidden',
      'tier-studio.style-presets.v1': '[{"id":"1","name":"Custom"}]',
      'tier-studio.language': 'zh-Hans',
      'tier-studio.languages/v1/zh-Hans.json': '{"locale":"zh-Hans","version":1,"messages":{}}',
      'tier-studio.languages/v2/fr.json': '{"locale":"fr","version":2,"messages":{}}',
      'external-app.token': 'keep-me',
      'other.preference': '1',
    });

    const resetState = vi.fn<() => void>();
    const notify = vi.fn<() => void>();

    await clearAllSavedData({ repository, storage, resetState, notify });

    expect(await repository.list()).toEqual([]);
    expect(await repository.database.assets.count()).toBe(0);
    expect(storage.getItem('tier-studio.theme.v1')).toBeNull();
    expect(storage.getItem('tier-studio.sidebar.v1')).toBeNull();
    expect(storage.getItem('tier-studio.style-presets.v1')).toBeNull();
    expect(storage.getItem('tier-studio.language')).toBeNull();
    expect(storage.getItem('tier-studio.languages/v1/zh-Hans.json')).toBeNull();
    expect(storage.getItem('tier-studio.languages/v2/fr.json')).toBeNull();
    expect(storage.getItem('external-app.token')).toBe('keep-me');
    expect(storage.getItem('other.preference')).toBe('1');
    expect(resetState).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('surfaces IndexedDB errors without wiping localStorage and supports retry', async () => {
    const repository = createRepository();
    const project = createSampleProject();
    await repository.save(project);
    const storage = createMemoryStorage({
      'tier-studio.theme.v1': 'dark',
      'unrelated.key': 'safe',
    });

    let failOnce = true;
    const flakyRepo = {
      async clearAll() {
        if (failOnce) {
          failOnce = false;
          throw new Error('IndexedDB unavailable');
        }
        await repository.clearAll();
      },
    };
    const resetState = vi.fn<() => void>();
    const notify = vi.fn<() => void>();

    await expect(
      clearAllSavedData({ repository: flakyRepo, storage, resetState, notify }),
    ).rejects.toThrow('IndexedDB unavailable');
    expect(storage.getItem('tier-studio.theme.v1')).toBe('dark');
    expect(resetState).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();

    await clearAllSavedData({ repository: flakyRepo, storage, resetState, notify });
    expect(await repository.list()).toEqual([]);
    expect(storage.getItem('tier-studio.theme.v1')).toBeNull();
    expect(storage.getItem('unrelated.key')).toBe('safe');
    expect(resetState).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('notifies open tabs on partial localStorage failure and succeeds idempotently on retry', async () => {
    const repository = createRepository();
    await repository.save(createSampleProject());
    const backing = createMemoryStorage({
      'tier-studio.theme.v1': 'dark',
      'external.keep': 'ok',
    });

    let failRemove = true;
    const flakyStorage: Storage = {
      get length() {
        return backing.length;
      },
      clear: () => backing.clear(),
      getItem: (key) => backing.getItem(key),
      key: (index) => backing.key(index),
      setItem: (key, value) => backing.setItem(key, value),
      removeItem: (key) => {
        if (failRemove) {
          failRemove = false;
          throw new Error('Storage locked');
        }
        backing.removeItem(key);
      },
    };
    const resetState = vi.fn<() => void>();
    const notify = vi.fn<() => void>();

    await expect(
      clearAllSavedData({ repository, storage: flakyStorage, resetState, notify }),
    ).rejects.toThrow('Storage locked');
    expect(await repository.list()).toEqual([]);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(resetState).not.toHaveBeenCalled();

    await clearAllSavedData({ repository, storage: flakyStorage, resetState, notify });
    expect(backing.getItem('tier-studio.theme.v1')).toBeNull();
    expect(backing.getItem('external.keep')).toBe('ok');
    expect(resetState).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('clearAppLocalStorage removes known keys even when storage iteration is sparse', () => {
    const removed: string[] = [];
    const minimalStorage = {
      length: 0,
      key: () => null,
      getItem: () => null,
      setItem: () => {},
      clear: () => {},
      removeItem: (key: string) => {
        removed.push(key);
      },
    } satisfies Storage;

    clearAppLocalStorage(minimalStorage);
    expect(removed).toContain('tier-studio.theme.v1');
    expect(removed).toContain('tier-studio.sidebar.v1');
    expect(removed).toContain('tier-studio.style-presets.v1');
    expect(removed).toContain('tier-studio.language');
    expect(removed).toContain('tier-studio.languages/v1/zh-Hans.json');
  });
});
