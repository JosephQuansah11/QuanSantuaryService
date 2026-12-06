import {Hymn, LocalAudioTrack, LrcLine} from '../types/domain';
import {offlineStore} from './OfflineStore';

const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.opus', '.webm'];

export function parseLrcContent(lrcText: string): LrcLine[] {
  const lines: LrcLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
  for (const rawLine of lrcText.split(/\r?\n/)) {
    const match = rawLine.match(regex);
    if (!match) continue;
    const min = parseInt(match[1], 10);
    const sec = parseInt(match[2], 10);
    const ms = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) : 0;
    const text = match[4].trim();
    if (text) {
      lines.push({timeSec: min * 60 + sec + ms / 1000, text});
    }
  }
  return lines.sort((a, b) => a.timeSec - b.timeSec);
}

/**
 * Extracts an SDA hymn number (1..695) and clean title from local file names like:
 * "214 - We Have This Hope.mp3", "SDA_Hymn_530.wav", "001 Praise to the Lord.mp3"
 */
export function inferHymnFromFileName(fileName: string): {
  hymnNumber: number | null;
  cleanTitle: string;
} {
  const baseName = fileName.replace(/\.[^/.]+$/, '');
  const numberMatch = baseName.match(/(?:hymn[_\s-]*|sda[_\s-]*|#|^)?0*(\d{1,3})(?=\b|[_\s-]|$)/i);
  let hymnNumber: number | null = null;
  if (numberMatch) {
    const parsed = parseInt(numberMatch[1], 10);
    if (parsed >= 1 && parsed <= 695) {
      hymnNumber = parsed;
    }
  }
  const cleanTitle = baseName
    .replace(/^(?:sda[_\s-]*)?(?:hymn[_\s-]*)?0*\d{1,3}[\s._-]*/i, '')
    .replace(/[_]+/g, ' ')
    .trim();
  return {
    hymnNumber,
    cleanTitle: cleanTitle || baseName,
  };
}

function measureAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    const cleanup = (dur: number) => {
      URL.revokeObjectURL(url);
      resolve(dur);
    };
    audio.onloadedmetadata = () => {
      cleanup(Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0);
    };
    audio.onerror = () => cleanup(0);
    audio.src = url;
  });
}

export interface SyncFolderReport {
  syncedTracks: LocalAudioTrack[];
  newCustomHymns: Hymn[];
  lrcMatchedCount: number;
}

export async function syncLocalFileList(
  files: File[],
  existingHymns: Hymn[],
  onProgress?: (done: number, total: number) => void
): Promise<SyncFolderReport> {
  const audioFiles: {file: File; relativePath: string}[] = [];
  const lrcMap = new Map<string, string>();
  const txtMap = new Map<string, string>();

  for (const f of files) {
    const rel = (f as File & {webkitRelativePath?: string}).webkitRelativePath || f.name;
    const lower = f.name.toLowerCase();
    const stem = lower.replace(/\.[^/.]+$/, '');
    if (AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      audioFiles.push({file: f, relativePath: rel});
    } else if (lower.endsWith('.lrc')) {
      lrcMap.set(stem, await f.text());
    } else if (lower.endsWith('.txt')) {
      txtMap.set(stem, await f.text());
    }
  }

  const syncedTracks: LocalAudioTrack[] = [];
  const newCustomHymns: Hymn[] = [];
  const knownNumbers = new Set(existingHymns.map((h) => h.number));
  let lrcMatchedCount = 0;

  for (let i = 0; i < audioFiles.length; i++) {
    const {file, relativePath} = audioFiles[i];
    const stem = file.name.toLowerCase().replace(/\.[^/.]+$/, '');
    const {hymnNumber, cleanTitle} = inferHymnFromFileName(file.name);
    const lrcText = lrcMap.get(stem);
    const txtLyrics = txtMap.get(stem);
    if (lrcText) lrcMatchedCount++;

    const durationSec = await measureAudioDuration(file);
    const trackId = `local:${relativePath}:${file.size}`;
    const matchedHymn = hymnNumber ? existingHymns.find((h) => h.number === hymnNumber) : undefined;

    const track: LocalAudioTrack = {
      id: trackId,
      hymnNumber,
      title: matchedHymn ? matchedHymn.title : cleanTitle,
      fileName: file.name,
      relativePath,
      mimeType: file.type || 'audio/mpeg',
      sizeBytes: file.size,
      durationSec,
      lrcText,
      syncedAt: Date.now(),
      hasOfflineBlob: true,
    };

    await offlineStore.saveAudioTrack(track, file);
    syncedTracks.push(track);

    // If the user's folder includes a hymn number not yet in the built-in sample or includes lyrics .txt/.lrc,
    // automatically register it so it's immediately searchable & presentable!
    if (hymnNumber !== null && !knownNumbers.has(hymnNumber)) {
      knownNumbers.add(hymnNumber);
      const lrcLines = lrcText ? parseLrcContent(lrcText) : [];
      const stanzas = txtLyrics
        ? txtLyrics
            .split(/\n\s*\n/)
            .filter(Boolean)
            .map((block, idx) => ({
              label: `Verse ${idx + 1}`,
              lines: block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
            }))
        : lrcLines.length > 0
          ? [{label: 'Synced Lyrics', lines: lrcLines.map((l) => l.text)}]
          : [
              {
                label: 'Local Audio Track',
                lines: [cleanTitle, `SDA Hymn #${hymnNumber} — Synced from ${file.name}`],
              },
            ];

      newCustomHymns.push({
        number: hymnNumber,
        title: cleanTitle,
        category: 'Synced Local Folder',
        stanzas,
        lrcLines,
      });
    }

    onProgress?.(i + 1, audioFiles.length);
  }

  if (newCustomHymns.length > 0) {
    await offlineStore.saveCustomHymns(newCustomHymns);
  }

  return {syncedTracks, newCustomHymns, lrcMatchedCount};
}

/**
 * Uses the File System Access API (`showDirectoryPicker`) when available,
 * gracefully traversing subdirectories for audio + LRC + lyric files.
 */
export async function pickDirectoryViaFileSystemAPI(): Promise<File[] | null> {
  const picker = (window as unknown as {
    showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;

  if (!picker) return null;

  const dirHandle = await picker();
  const collected: File[] = [];

  async function walk(handle: FileSystemDirectoryHandle, prefix: string) {
    const iter = (handle as unknown as {
      values: () => AsyncIterable<FileSystemFileHandle | FileSystemDirectoryHandle>;
    }).values();
    for await (const entry of iter) {
      if (entry.kind === 'file') {
        const file = await (entry as FileSystemFileHandle).getFile();
        Object.defineProperty(file, 'webkitRelativePath', {
          value: `${prefix}${entry.name}`,
          writable: false,
        });
        collected.push(file);
      } else if (entry.kind === 'directory') {
        await walk(entry as FileSystemDirectoryHandle, `${prefix}${entry.name}/`);
      }
    }
  }

  await walk(dirHandle, `${dirHandle.name}/`);
  return collected;
}
