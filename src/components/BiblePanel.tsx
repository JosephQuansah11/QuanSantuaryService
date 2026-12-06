import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CloudDownload,
  Columns2,
  Download,
  Globe,
  ListOrdered,
  Play,
  Plus,
  RefreshCw,
  Rows2,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  FEATURED_INTERNET_BIBLES,
  fetchInternetBibleCatalog,
} from '../core/BibleDownloader';
import {BIBLE_BOOKS, getBookDisplayName} from '../data/bibleData';
import {
  BibleLanguageCode,
  BibleVerse,
  BibleVersionMeta,
  DualLanguageLayout,
  InternetBibleCatalogEntry,
  OfflinePackStatus,
} from '../types/domain';

interface BiblePanelProps {
  verses: BibleVerse[];
  availableVersions: BibleVersionMeta[];
  activeVersion: BibleLanguageCode;
  secondaryVersion: BibleLanguageCode | null;
  dualLanguageEnabled: boolean;
  dualLayout: DualLanguageLayout;
  onChangeDualLayout: (layout: DualLanguageLayout) => void;
  onSelectVersion: (v: BibleLanguageCode) => void;
  onSelectSecondaryVersion: (v: BibleLanguageCode | null) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  filteredVerseIds: string[] | null;
  activeVerseId: string | null;
  onPresentVerse: (verse: BibleVerse) => void;
  queuedVerses: BibleVerse[];
  onToggleQueueVerse: (verse: BibleVerse) => void;
  onQueueVersesBatch: (verses: BibleVerse[]) => void;
  onMoveQueueVerse: (index: number, dir: -1 | 1) => void;
  onRemoveQueueVerse: (index: number) => void;
  onClearQueue: () => void;
  onPresentQueue: () => void;
  offlinePacks: OfflinePackStatus[];
  onDownloadPack: (code: BibleLanguageCode) => void;
  onDownloadInternetBible: (
    entry: InternetBibleCatalogEntry,
    onProgress: (msg: string) => void
  ) => Promise<void>;
  onImportCustomBible: (file: File) => Promise<void>;
}

export const BiblePanel: React.FC<BiblePanelProps> = ({
  verses,
  availableVersions,
  activeVersion,
  secondaryVersion,
  dualLanguageEnabled,
  dualLayout,
  onChangeDualLayout,
  onSelectVersion,
  onSelectSecondaryVersion,
  searchQuery,
  onSearchQueryChange,
  filteredVerseIds,
  activeVerseId,
  onPresentVerse,
  queuedVerses,
  onToggleQueueVerse,
  onQueueVersesBatch,
  onMoveQueueVerse,
  onRemoveQueueVerse,
  onClearQueue,
  onPresentQueue,
  offlinePacks,
  onDownloadPack,
  onDownloadInternetBible,
  onImportCustomBible,
}) => {
  const [selectedBookId, setSelectedBookId] = useState<string>('all');
  const [selectedChapter, setSelectedChapter] = useState<string>('all');
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Bible Show 5 Online Catalog State
  const [showOnlineLibrary, setShowOnlineLibrary] = useState(false);
  const [catalogEntries, setCatalogEntries] = useState<InternetBibleCatalogEntry[]>(
    FEATURED_INTERNET_BIBLES
  );
  const [catalogQuery, setCatalogQuery] = useState('');
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [downloadingAbbr, setDownloadingAbbr] = useState<string | null>(null);
  const [downloadStatusMsg, setDownloadStatusMsg] = useState<string | null>(null);

  const [isBatchInstallingTwi, setIsBatchInstallingTwi] = useState(false);

  const installedAbbrSet = useMemo(() => {
    return new Set(
      availableVersions
        .filter((v) => v.code.startsWith('web:'))
        .map((v) => v.code.replace('web:', '').toLowerCase())
    );
  }, [availableVersions]);

  const asanteCatalogEntries = useMemo(
    () =>
      catalogEntries.filter((c) =>
        `${c.translation} ${c.language}`.toLowerCase().includes('asante')
      ),
    [catalogEntries]
  );

  const allAsanteInstalled =
    asanteCatalogEntries.length > 0 &&
    asanteCatalogEntries.every((c) => installedAbbrSet.has(c.abbreviation.toLowerCase()));

  const versionVerses = useMemo(
    () => verses.filter((v) => v.version === activeVersion),
    [verses, activeVersion]
  );

  const booksInActiveVersion = useMemo(() => {
    const presentIds = new Set(versionVerses.map((v) => v.bookId));
    return BIBLE_BOOKS.filter((b) => presentIds.has(b.id));
  }, [versionVerses]);

  const chaptersInSelectedBook = useMemo(() => {
    if (selectedBookId === 'all') return [];
    const chSet = new Set<number>();
    for (const v of versionVerses) {
      if (v.bookId === selectedBookId) chSet.add(v.chapter);
    }
    return Array.from(chSet).sort((a, b) => a - b);
  }, [versionVerses, selectedBookId]);

  const visibleVerses = useMemo(() => {
    let list = versionVerses;
    if (selectedBookId !== 'all') {
      list = list.filter((v) => v.bookId === selectedBookId);
      if (selectedChapter !== 'all') {
        list = list.filter((v) => v.chapter === Number(selectedChapter));
      }
    }
    if (filteredVerseIds !== null && searchQuery.trim().length > 0) {
      const idSet = new Set(filteredVerseIds);
      list = list.filter((v) => idSet.has(v.id));
    }
    return list.slice(0, 150);
  }, [versionVerses, selectedBookId, selectedChapter, filteredVerseIds, searchQuery]);

  const activePack = offlinePacks.find((p) => p.id === `bible:${activeVersion}`);
  const activeMeta = availableVersions.find((v) => v.code === activeVersion);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onImportCustomBible(file);
    setImportNotice(`Imported ${file.name} for offline projection.`);
    e.target.value = '';
  };

  const handleLoadFullCatalog = async () => {
    setIsLoadingCatalog(true);
    setDownloadStatusMsg(null);
    try {
      const full = await fetchInternetBibleCatalog();
      setCatalogEntries(full);
      setDownloadStatusMsg(`Loaded ${full.length} Bible modules from online repository.`);
    } catch {
      setDownloadStatusMsg('Network unavailable — showing curated offline catalog list.');
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  const handleDownloadVersion = async (entry: InternetBibleCatalogEntry) => {
    const code = `web:${entry.abbreviation.toLowerCase()}`;
    if (installedAbbrSet.has(entry.abbreviation.toLowerCase())) {
      onSelectVersion(code);
      setSelectedBookId('all');
      setSelectedChapter('all');
      setDownloadStatusMsg(`Switched active version to ${entry.translation}.`);
      return;
    }

    setDownloadingAbbr(entry.abbreviation);
    setDownloadStatusMsg(`Starting download for ${entry.translation}...`);
    try {
      await onDownloadInternetBible(entry, (msg) => setDownloadStatusMsg(msg));
      setDownloadStatusMsg(
        `Installed ${entry.translation} (${entry.abbreviation.toUpperCase()}) for online & offline presentation.`
      );
    } catch (err) {
      setDownloadStatusMsg(
        err instanceof Error ? err.message : 'Failed to download Bible version.'
      );
    } finally {
      setDownloadingAbbr(null);
    }
  };

  const handleInstallAllAsanteTwi = async () => {
    if (asanteCatalogEntries.length === 0) return;
    setIsBatchInstallingTwi(true);
    let installedCount = 0;
    try {
      for (const entry of asanteCatalogEntries) {
        if (installedAbbrSet.has(entry.abbreviation.toLowerCase())) {
          installedCount += 1;
          continue;
        }
        setDownloadingAbbr(entry.abbreviation);
        await onDownloadInternetBible(entry, (msg) => setDownloadStatusMsg(msg));
        installedCount += 1;
      }
      setDownloadStatusMsg(
        `All ${installedCount} Asante Twi Bible versions are installed and cached offline.`
      );
    } catch (err) {
      setDownloadStatusMsg(
        err instanceof Error ? err.message : 'Failed while installing Asante Twi versions.'
      );
    } finally {
      setDownloadingAbbr(null);
      setIsBatchInstallingTwi(false);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    if (!q) return catalogEntries.slice(0, 40);
    return catalogEntries
      .filter(
        (c) =>
          c.translation.toLowerCase().includes(q) ||
          c.language.toLowerCase().includes(q) ||
          c.abbreviation.toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [catalogEntries, catalogQuery]);

  return (
    <div className="flex flex-col gap-4">
      {/* Primary Version Tabs + Bible Show 5 Online Downloader Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
          {availableVersions.map((ver) => {
            const active = ver.code === activeVersion;
            return (
              <button
                key={ver.code}
                type="button"
                onClick={() => {
                  onSelectVersion(ver.code);
                  setSelectedBookId('all');
                  setSelectedChapter('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                {ver.nativeName}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowOnlineLibrary((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              showOnlineLibrary
                ? 'bg-amber-600 text-white'
                : 'border border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
            }`}
          >
            <CloudDownload className="w-3.5 h-3.5" />
            Download Bible Versions
          </button>

          <button
            type="button"
            onClick={() => onDownloadPack(activeVersion)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-800 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {activePack?.downloaded ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                Offline Ready
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Cache Offline
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bible Show 5 Online Version Downloader Panel */}
      {showOnlineLibrary && (
        <div className="rounded-xl border border-amber-500/40 bg-white dark:bg-stone-900 p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Online Bible Versions Library
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Download complete 66-book Bible versions—including all Asante Twi and Akuapem Twi editions—for offline worship.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleInstallAllAsanteTwi()}
                disabled={isBatchInstallingTwi || downloadingAbbr !== null || allAsanteInstalled}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  allAsanteInstalled
                    ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50'
                }`}
              >
                {allAsanteInstalled ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    All Asante Twi Ready ({asanteCatalogEntries.length})
                  </>
                ) : isBatchInstallingTwi ? (
                  'Installing Asante Twi...'
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    Install All Asante Twi ({asanteCatalogEntries.length})
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleLoadFullCatalog()}
                disabled={isLoadingCatalog}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCatalog ? 'animate-spin' : ''}`} />
                {isLoadingCatalog ? 'Loading Catalog...' : 'Browse 100+ Online Versions'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              ['', 'All'],
              ['Asante Twi', 'Asante Twi (3)'],
              ['Akuapem Twi', 'Akuapem Twi (2)'],
              ['English', 'English'],
              ['German', 'German'],
              ['Dutch', 'Dutch'],
            ].map(([queryVal, label]) => {
              const selected = catalogQuery.toLowerCase() === queryVal.toLowerCase();
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setCatalogQuery(queryVal)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-amber-600 text-white'
                      : 'border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={catalogQuery}
            onChange={(e) => setCatalogQuery(e.target.value)}
            placeholder="Filter online versions by language or name (e.g. Asante Twi, Akuapem Twi, German, Dutch, KJV)..."
            className="w-full rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
          />

          {downloadStatusMsg && (
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
              {downloadStatusMsg}
            </p>
          )}

          <div className="divide-y divide-stone-200 dark:divide-stone-800 rounded-lg border border-stone-200 dark:border-stone-800 max-h-56 overflow-y-auto">
            {filteredCatalog.map((entry) => {
              const isInstalled = installedAbbrSet.has(entry.abbreviation.toLowerCase());
              const isBusy = downloadingAbbr === entry.abbreviation;
              return (
                <div
                  key={entry.abbreviation}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-stone-900 dark:text-stone-100 truncate">
                      {entry.translation}
                    </p>
                    <p className="text-stone-500 dark:text-stone-400">
                      {entry.language} · <span className="font-mono-tabular uppercase">{entry.abbreviation}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={downloadingAbbr !== null && !isInstalled}
                    onClick={() => void handleDownloadVersion(entry)}
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      isInstalled
                        ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                        : 'bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50'
                    }`}
                  >
                    {isBusy ? (
                      'Downloading...'
                    ) : isInstalled ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Installed (Use)
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        Download & Use
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Dual Language Secondary Picker + Equal-Font Stage Layout Selector */}
      {dualLanguageEnabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/50 px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-stone-700 dark:text-stone-300 whitespace-nowrap">
              2nd Language Version
            </span>
            <select
              value={secondaryVersion ?? ''}
              onChange={(e) =>
                onSelectSecondaryVersion(
                  e.target.value ? (e.target.value as BibleLanguageCode) : null
                )
              }
              className="rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1 text-xs text-stone-900 dark:text-stone-100"
            >
              <option value="">Single Language Only</option>
              {availableVersions
                .filter((v) => v.code !== activeVersion)
                .map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.nativeName}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-500 dark:text-stone-400">Presentation Layout:</span>
            <div className="flex items-center p-0.5 rounded-md bg-white dark:bg-stone-950 border border-stone-200 dark:border-stone-800">
              <button
                type="button"
                onClick={() => onChangeDualLayout('side-by-side')}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                  dualLayout === 'side-by-side'
                    ? 'bg-amber-600 text-white'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Columns2 className="w-3 h-3" />
                Side by Side
              </button>
              <button
                type="button"
                onClick={() => onChangeDualLayout('stacked')}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                  dualLayout === 'stacked'
                    ? 'bg-amber-600 text-white'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Rows2 className="w-3 h-3" />
                Stacked
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search Bar & Book / Chapter Filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search verse reference (John 3:16, Psalm 23) or keyword..."
            className="w-full rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 pl-9 pr-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
        </div>

        <select
          value={selectedBookId}
          onChange={(e) => {
            setSelectedBookId(e.target.value);
            setSelectedChapter('all');
          }}
          className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2 text-sm text-stone-800 dark:text-stone-200"
          aria-label="Filter by Bible book"
        >
          <option value="all">All Books</option>
          {booksInActiveVersion.map((book) => (
            <option key={book.id} value={book.id}>
              {getBookDisplayName(book, activeVersion)}
            </option>
          ))}
        </select>

        {selectedBookId !== 'all' && chaptersInSelectedBook.length > 0 && (
          <select
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2 text-sm text-stone-800 dark:text-stone-200"
            aria-label="Filter by chapter"
          >
            <option value="all">All Ch.</option>
            {chaptersInSelectedBook.map((ch) => (
              <option key={ch} value={String(ch)}>
                Ch. {ch}
              </option>
            ))}
          </select>
        )}

        <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap shrink-0">
          <Upload className="w-3.5 h-3.5" />
          Import JSON
          <input type="file" accept=".json" onChange={handleFileChange} className="hidden" />
        </label>

        {visibleVerses.length > 1 && (
          <button
            type="button"
            onClick={() => onQueueVersesBatch(visibleVerses.slice(0, 15))}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Add visible Bible verses (up to 15) into Opened Texts Queue"
          >
            <Plus className="w-3.5 h-3.5" />
            Queue Shown
          </button>
        )}
      </div>

      {importNotice && (
        <p className="text-xs text-emerald-600 dark:text-emerald-400">{importNotice}</p>
      )}

      {/* Multi-Text Opened Bible Passages Queue */}
      {queuedVerses.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/10 p-3.5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListOrdered className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                Opened Bible Texts ({queuedVerses.length})
              </span>
              <span className="text-xs text-stone-500 dark:text-stone-400">
                Use Next / Prev or Arrow keys to move through queued scriptures in order.
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPresentQueue}
                className="inline-flex items-center gap-1 rounded-md bg-amber-600 hover:bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3" />
                Present Fullscreen
              </button>
              <button
                type="button"
                onClick={onClearQueue}
                className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                Clear
              </button>
            </div>
          </div>

          <div className="flex flex-col divide-y divide-stone-200/80 dark:divide-stone-800 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70 max-h-44 overflow-y-auto">
            {queuedVerses.map((qv, idx) => {
              const isPresenting = qv.id === activeVerseId;
              return (
                <div
                  key={qv.id}
                  className={`flex items-center justify-between gap-2 px-3 py-1.5 text-xs ${
                    isPresenting ? 'bg-amber-500/15' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPresentVerse(qv)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span className="font-mono-tabular font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
                      {qv.bookName} {qv.chapter}:{qv.verse}
                    </span>
                    <span className="text-stone-500 dark:text-stone-400 truncate">
                      {qv.text}
                    </span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMoveQueueVerse(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 disabled:opacity-30 cursor-pointer"
                      aria-label="Move verse up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveQueueVerse(idx, 1)}
                      disabled={idx === queuedVerses.length - 1}
                      className="p-1 rounded hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 disabled:opacity-30 cursor-pointer"
                      aria-label="Move verse down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveQueueVerse(idx)}
                      className="p-1 rounded hover:bg-red-500/10 text-stone-400 hover:text-red-500 cursor-pointer"
                      aria-label="Remove from queue"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Scripture Verse Rows */}
      <div className="flex flex-col divide-y divide-stone-200 dark:divide-stone-800 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 max-h-[450px] overflow-y-auto">
        {visibleVerses.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
            <BookOpen className="w-6 h-6 mx-auto mb-2 opacity-60" />
            No verses matched your query in {activeMeta?.nativeName ?? activeVersion}.
          </div>
        ) : (
          visibleVerses.map((v) => {
            const isSelected = v.id === activeVerseId;
            const queueIdx = queuedVerses.findIndex((q) => q.id === v.id);
            const isQueued = queueIdx >= 0;
            return (
              <div
                key={v.id}
                className={`px-4 py-3 flex items-start justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'bg-amber-500/10 dark:bg-amber-500/15'
                    : 'hover:bg-stone-50 dark:hover:bg-stone-800/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPresentVerse(v)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 font-mono-tabular">
                      {v.bookName} {v.chapter}:{v.verse}
                    </span>
                    <span className="text-xs text-stone-400">Click to present fullscreen</span>
                  </div>
                  <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                    {v.text}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleQueueVerse(v)}
                  className={`mt-0.5 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isQueued
                      ? 'bg-amber-600 text-white hover:bg-amber-500'
                      : 'border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:border-amber-500'
                  }`}
                >
                  {isQueued ? (
                    <>
                      <Check className="w-3 h-3" />
                      Queued #{queueIdx + 1}
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3" />
                      Queue
                    </>
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
