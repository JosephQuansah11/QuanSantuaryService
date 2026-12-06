import {
  BibleVerse,
  Hymn,
  LocalAudioTrack,
  OfflinePackStatus,
  Playlist,
  StageTheme,
} from '../types/domain';

const DB_NAME = 'SanctuaryPresenterDB';
const DB_VERSION = 1;

interface StoredAudioBlob {
  id: string;
  blob: Blob;
}

class OfflineStoreService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('audioTracks')) {
          db.createObjectStore('audioTracks', {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains('audioBlobs')) {
          db.createObjectStore('audioBlobs', {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains('playlists')) {
          db.createObjectStore('playlists', {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains('themes')) {
          db.createObjectStore('themes', {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains('offlinePacks')) {
          db.createObjectStore('offlinePacks', {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains('customBible')) {
          db.createObjectStore('customBible', {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains('customHymns')) {
          db.createObjectStore('customHymns', {keyPath: 'number'});
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', {keyPath: 'key'});
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return this.dbPromise;
  }

  private async withStore<T>(
    storeName: string,
    mode: IDBTransactionMode,
    op: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = op(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async saveAudioTrack(track: LocalAudioTrack, fileBlob: Blob): Promise<void> {
    await this.withStore('audioTracks', 'readwrite', (s) => s.put(track));
    await this.withStore('audioBlobs', 'readwrite', (s) =>
      s.put({id: track.id, blob: fileBlob} satisfies StoredAudioBlob)
    );
  }

  async getAllAudioTracks(): Promise<LocalAudioTrack[]> {
    return this.withStore<LocalAudioTrack[]>('audioTracks', 'readonly', (s) => s.getAll());
  }

  async getAudioBlob(id: string): Promise<Blob | null> {
    const record = await this.withStore<StoredAudioBlob | undefined>('audioBlobs', 'readonly', (s) =>
      s.get(id)
    );
    return record?.blob ?? null;
  }

  async removeAudioTrack(id: string): Promise<void> {
    await this.withStore('audioTracks', 'readwrite', (s) => s.delete(id));
    await this.withStore('audioBlobs', 'readwrite', (s) => s.delete(id));
  }

  async clearAllAudioTracks(): Promise<void> {
    await this.withStore('audioTracks', 'readwrite', (s) => s.clear());
    await this.withStore('audioBlobs', 'readwrite', (s) => s.clear());
  }

  async savePlaylist(playlist: Playlist): Promise<void> {
    await this.withStore('playlists', 'readwrite', (s) => s.put(playlist));
  }

  async getAllPlaylists(): Promise<Playlist[]> {
    return this.withStore<Playlist[]>('playlists', 'readonly', (s) => s.getAll());
  }

  async deletePlaylist(id: string): Promise<void> {
    await this.withStore('playlists', 'readwrite', (s) => s.delete(id));
  }

  async saveTheme(theme: StageTheme): Promise<void> {
    await this.withStore('themes', 'readwrite', (s) => s.put(theme));
  }

  async getAllCustomThemes(): Promise<StageTheme[]> {
    return this.withStore<StageTheme[]>('themes', 'readonly', (s) => s.getAll());
  }

  async deleteTheme(id: string): Promise<void> {
    await this.withStore('themes', 'readwrite', (s) => s.delete(id));
  }

  async saveOfflinePack(pack: OfflinePackStatus): Promise<void> {
    await this.withStore('offlinePacks', 'readwrite', (s) => s.put(pack));
  }

  async getOfflinePacks(): Promise<OfflinePackStatus[]> {
    return this.withStore<OfflinePackStatus[]>('offlinePacks', 'readonly', (s) => s.getAll());
  }

  async saveCustomBibleVerses(verses: BibleVerse[]): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('customBible', 'readwrite');
      const store = tx.objectStore('customBible');
      for (const v of verses) {
        store.put(v);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getCustomBibleVerses(): Promise<BibleVerse[]> {
    return this.withStore<BibleVerse[]>('customBible', 'readonly', (s) => s.getAll());
  }

  async saveCustomHymns(hymns: Hymn[]): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('customHymns', 'readwrite');
      const store = tx.objectStore('customHymns');
      for (const h of hymns) {
        store.put(h);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async saveCustomHymn(hymn: Hymn): Promise<void> {
    await this.withStore('customHymns', 'readwrite', (s) => s.put(hymn));
  }

  async getCustomHymns(): Promise<Hymn[]> {
    return this.withStore<Hymn[]>('customHymns', 'readonly', (s) => s.getAll());
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    await this.withStore('settings', 'readwrite', (s) => s.put({key, value}));
  }

  async getSetting<T>(key: string): Promise<T | null> {
    const res = await this.withStore<{key: string; value: T} | undefined>(
      'settings',
      'readonly',
      (s) => s.get(key)
    );
    return res ? res.value : null;
  }

  async getEstimatedUsageMb(): Promise<number> {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (est.usage) {
        return Math.round((est.usage / (1024 * 1024)) * 10) / 10;
      }
    }
    return 0;
  }
}

export const offlineStore = new OfflineStoreService();
