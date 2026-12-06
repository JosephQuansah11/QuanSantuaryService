import React, {useMemo, useRef, useState} from 'react';
import {
  FolderSync,
  Languages,
  ListPlus,
  Music2,
  Pencil,
  Play,
  Presentation,
  Search,
  Trash2,
  Type,
} from 'lucide-react';
import {
  Hymn,
  HymnalDisplayLanguage,
  HymnStanza,
  LocalAudioTrack,
  Playlist,
} from '../types/domain';

interface HymnalPanelProps {
  hymns: Hymn[];
  localTracks: LocalAudioTrack[];
  playlists: Playlist[];
  hymnalLanguage: HymnalDisplayLanguage;
  onChangeHymnalLanguage: (lang: HymnalDisplayLanguage) => void;
  aggreyFontStatus: string;
  onUploadAggreyFont: (file: File) => Promise<void>;
  onSaveHymnTwi: (number: number, twTitle: string, twStanzas: HymnStanza[]) => Promise<void>;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  filteredHymnNumbers: number[] | null;
  activeHymnNumber: number | null;
  playingTrackId: string | null;
  isPlaying: boolean;
  syncProgress: {done: number; total: number} | null;
  onSyncFolderDirectoryPicker: () => Promise<void>;
  onSyncFallbackFiles: (files: FileList) => Promise<void>;
  onClearLocalTracks: () => Promise<void>;
  onPresentHymn: (hymn: Hymn, playAudio: boolean) => void;
  onAddHymnToPlaylist: (playlistId: string, hymnNumber: number) => void;
}

export const HymnalPanel: React.FC<HymnalPanelProps> = ({
  hymns,
  localTracks,
  playlists,
  hymnalLanguage,
  onChangeHymnalLanguage,
  aggreyFontStatus,
  onUploadAggreyFont,
  onSaveHymnTwi,
  searchQuery,
  onSearchQueryChange,
  filteredHymnNumbers,
  activeHymnNumber,
  playingTrackId,
  isPlaying,
  syncProgress,
  onSyncFolderDirectoryPicker,
  onSyncFallbackFiles,
  onClearLocalTracks,
  onPresentHymn,
  onAddHymnToPlaylist,
}) => {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [syncedOnly, setSyncedOnly] = useState(false);
  const [addingHymnNum, setAddingHymnNum] = useState<number | null>(null);
  const [editingTwiHymn, setEditingTwiHymn] = useState<Hymn | null>(null);
  const [editTwTitle, setEditTwTitle] = useState('');
  const [editTwLyricsText, setEditTwLyricsText] = useState('');

  const trackByHymnNumber = useMemo(() => {
    const map = new Map<number, LocalAudioTrack>();
    for (const t of localTracks) {
      if (t.hymnNumber !== null) {
        map.set(t.hymnNumber, t);
      }
    }
    return map;
  }, [localTracks]);

  const categories = useMemo(() => {
    return Array.from(new Set(hymns.map((h) => h.category))).sort();
  }, [hymns]);

  const visibleHymns = useMemo(() => {
    let list = [...hymns].sort((a, b) => a.number - b.number);
    if (categoryFilter !== 'all') {
      list = list.filter((h) => h.category === categoryFilter);
    }
    if (syncedOnly) {
      list = list.filter((h) => trackByHymnNumber.has(h.number));
    }
    if (filteredHymnNumbers !== null && searchQuery.trim().length > 0) {
      const numSet = new Set(filteredHymnNumbers);
      list = list.filter((h) => numSet.has(h.number));
    }
    return list;
  }, [hymns, categoryFilter, syncedOnly, filteredHymnNumbers, searchQuery, trackByHymnNumber]);

  const unmatchedLocalTracks = useMemo(
    () => localTracks.filter((t) => t.hymnNumber === null),
    [localTracks]
  );

  const openTwiEditor = (h: Hymn) => {
    setEditingTwiHymn(h);
    setEditTwTitle(h.twTitle ?? '');
    const existing = h.twStanzas
      ? h.twStanzas.map((s) => s.lines.join('\n')).join('\n\n')
      : '';
    setEditTwLyricsText(existing);
  };

  const handleSaveTwiEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTwiHymn) return;
    const blocks = editTwLyricsText
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .filter(Boolean);
    const parsedStanzas: HymnStanza[] = blocks.map((block, idx) => ({
      label: `Nkyekyɛmu ${idx + 1}`,
      lines: block
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    }));
    await onSaveHymnTwi(
      editingTwiHymn.number,
      editTwTitle.trim() || editingTwiHymn.title,
      parsedStanzas
    );
    setEditingTwiHymn(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Local SDA Hymns Folder Sync Bar */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            Local SDA Hymns Folder Sync
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {localTracks.length > 0
              ? `${localTracks.length} local audio tracks cached in IndexedDB for offline playback.`
              : 'Select your local SDA hymns folder (.mp3, .wav, .m4a, .lrc, .txt) to sync and play offline.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onSyncFolderDirectoryPicker()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FolderSync className="w-3.5 h-3.5" />
            Sync Hymns Folder
          </button>

          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Browse Files
          </button>

          {localTracks.length > 0 && (
            <button
              type="button"
              onClick={() => void onClearLocalTracks()}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-700 px-2.5 py-2 text-xs text-stone-500 hover:text-red-500 transition-colors cursor-pointer"
              aria-label="Clear synced local audio"
              title="Clear synced local audio"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void onSyncFallbackFiles(e.target.files);
                e.target.value = '';
              }
            }}
            className="hidden"
          />
        </div>
      </div>

      {/* Hymnal Language & Ghanaian Twi Aggrey Default Font Bar */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Languages className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-stone-950 border border-stone-200 dark:border-stone-800">
            {(
              [
                ['tw+en', 'Twi + English'],
                ['tw', 'Akuapem Twi'],
                ['en', 'English Only'],
              ] as [HymnalDisplayLanguage, string][]
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeHymnalLanguage(code)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  hymnalLanguage === code
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-stone-500 dark:text-stone-400 font-hymnal-aggrey">
            Font: {aggreyFontStatus}
          </span>
          <button
            type="button"
            onClick={() => fontInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-stone-700 px-2.5 py-1 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap"
            title="Optional: load your local Aggrey.ttf or .otf font file for offline use"
          >
            <Type className="w-3.5 h-3.5" />
            Load Aggrey Font File
          </button>
          <input
            ref={fontInputRef}
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                void onUploadAggreyFont(f);
                e.target.value = '';
              }
            }}
            className="hidden"
          />
        </div>
      </div>

      {syncProgress && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 font-mono-tabular">
          Syncing local audio to offline vault: {syncProgress.done} / {syncProgress.total} files
        </div>
      )}

      {/* Search & Category / Synced Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Filter hymns by number, English or Twi title, or lyrics..."
            className="w-full rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 pl-9 pr-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2 text-sm text-stone-800 dark:text-stone-200"
          aria-label="Filter by hymn category"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setSyncedOnly(!syncedOnly)}
          className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            syncedOnly
              ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
              : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300'
          }`}
        >
          Synced Audio Only
        </button>
      </div>

      {/* Inline Twi Translation Editor (for local synced or custom hymns) */}
      {editingTwiHymn && (
        <form
          onSubmit={handleSaveTwiEdit}
          className="rounded-xl border border-amber-500/40 bg-white dark:bg-stone-900 p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100 font-hymnal-aggrey">
              Edit Akuapem Twi Version — Hymn #{editingTwiHymn.number}
            </h4>
            <button
              type="button"
              onClick={() => setEditingTwiHymn(null)}
              className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <input
            type="text"
            value={editTwTitle}
            onChange={(e) => setEditTwTitle(e.target.value)}
            placeholder="Twi Hymn Title (e.g. Wo Nokwaredi So)"
            className="font-hymnal-aggrey rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
          />
          <textarea
            rows={5}
            value={editTwLyricsText}
            onChange={(e) => setEditTwLyricsText(e.target.value)}
            placeholder="Paste Akuapem Twi stanzas separated by blank lines..."
            className="font-hymnal-aggrey rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Save Twi Version Offline
            </button>
          </div>
        </form>
      )}

      {/* Hymnal Track List */}
      <div className="flex flex-col divide-y divide-stone-200 dark:divide-stone-800 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 max-h-[430px] overflow-y-auto">
        {visibleHymns.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
            <Music2 className="w-6 h-6 mx-auto mb-2 opacity-60" />
            No hymns match your current filter.
          </div>
        ) : (
          visibleHymns.map((h) => {
            const localTrack = trackByHymnNumber.get(h.number);
            const isPresenting = h.number === activeHymnNumber;
            const isTrackPlaying = localTrack && playingTrackId === localTrack.id && isPlaying;
            const hasTwi = Boolean(h.twStanzas && h.twStanzas.length > 0);

            return (
              <div
                key={h.number}
                className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                  isPresenting
                    ? 'bg-amber-500/10 dark:bg-amber-500/15'
                    : 'hover:bg-stone-50 dark:hover:bg-stone-800/60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                    <span className="font-mono-tabular font-semibold text-amber-700 dark:text-amber-400">
                      #{String(h.number).padStart(3, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{h.category}</span>
                    {hasTwi && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Twi + EN</span>
                      </>
                    )}
                    {localTrack && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          Audio Synced
                        </span>
                      </>
                    )}
                  </div>

                  {/* Primary Title in Ghanaian Twi Aggrey Default Font */}
                  <p className="font-hymnal-aggrey text-base font-semibold text-stone-900 dark:text-stone-100 truncate mt-0.5">
                    {hymnalLanguage === 'en'
                      ? h.title
                      : h.twTitle
                        ? `${h.twTitle}${hymnalLanguage === 'tw+en' ? ` — ${h.title}` : ''}`
                        : h.title}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 relative">
                  <button
                    type="button"
                    onClick={() => openTwiEditor(h)}
                    className="inline-flex items-center justify-center rounded-md border border-stone-200 dark:border-stone-700 p-1.5 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                    title={hasTwi ? 'Edit Twi lyrics' : 'Add Twi lyrics'}
                    aria-label="Edit Twi lyrics"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onPresentHymn(h, false)}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-stone-700 px-2.5 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    Present
                  </button>

                  <button
                    type="button"
                    onClick={() => onPresentHymn(h, true)}
                    disabled={!localTrack}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      localTrack
                        ? 'bg-amber-600 text-white hover:bg-amber-500 cursor-pointer'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-400 dark:text-stone-600 cursor-not-allowed'
                    }`}
                    title={
                      localTrack
                        ? `Play ${localTrack.fileName} and present lyrics`
                        : 'Sync local audio folder to enable track playback'
                    }
                  >
                    <Play className="w-3.5 h-3.5" />
                    {isTrackPlaying ? 'Playing' : 'Play'}
                  </button>

                  {playlists.length > 0 && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setAddingHymnNum(addingHymnNum === h.number ? null : h.number)
                        }
                        className="inline-flex items-center justify-center rounded-md border border-stone-200 dark:border-stone-700 p-1.5 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        aria-label="Add to playlist"
                        title="Add to playlist"
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                      </button>

                      {addingHymnNum === h.number && (
                        <div className="absolute right-0 top-full mt-1 z-30 w-48 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 shadow-lg py-1">
                          {playlists.map((pl) => (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() => {
                                onAddHymnToPlaylist(pl.id, h.number);
                                setAddingHymnNum(null);
                              }}
                              className="w-full text-left px-3 py-1.5 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 truncate cursor-pointer"
                            >
                              + {pl.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {unmatchedLocalTracks.length > 0 && (
        <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/50 px-3 py-2 text-xs text-stone-600 dark:text-stone-400">
          {unmatchedLocalTracks.length} synced audio files had no hymn number in their filename (include numbers like{' '}
          <span className="font-mono-tabular">214 - We Have This Hope.mp3</span> for automatic SDA Hymnal lyric pairing).
        </div>
      )}
    </div>
  );
};
