import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Mic,
  MicOff,
  Moon,
  RefreshCw,
  Sun,
  Terminal,
  WifiOff,
} from 'lucide-react';
import {AudioMixerDeck} from './components/AudioMixerDeck';
import {BiblePanel} from './components/BiblePanel';
import {HymnalPanel} from './components/HymnalPanel';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {PlaylistsPanel} from './components/PlaylistsPanel';
import {PluginsOfflinePanel} from './components/PluginsOfflinePanel';
import {StageCanvas} from './components/StageCanvas';
import {ThemesPanel} from './components/ThemesPanel';
import {VoiceControlModal} from './components/VoiceControlModal';
import {audioEngine} from './core/AudioEngine';
import {eventBus} from './core/EventBus';
import {
  parseLrcContent,
  pickDirectoryViaFileSystemAPI,
  syncLocalFileList,
} from './core/LocalFolderSync';
import {downloadInternetBibleVersion} from './core/BibleDownloader';
import {offlineStore} from './core/OfflineStore';
import {pluginManager} from './core/PluginManager';
import {BIBLE_BOOKS, BIBLE_VERSIONS, buildBuiltInBibleVerses} from './data/bibleData';
import {BUILT_IN_SDA_HYMNS} from './data/sdaHymnal';
import {BUILT_IN_THEMES} from './data/themes';
import {useDisplayScreens} from './hooks/useDisplayScreens';
import {useSearchWorker} from './hooks/useSearchWorker';
import {useVocalControl} from './hooks/useVocalControl';
import {
  AudioPlaybackState,
  BibleLanguageCode,
  BibleVerse,
  BibleVersionMeta,
  DualLanguageLayout,
  Hymn,
  HymnalDisplayLanguage,
  HymnStanza,
  InternetBibleCatalogEntry,
  LocalAudioTrack,
  OfflinePackStatus,
  Playlist,
  PresentationSlide,
  StageTheme,
  StudioPlugin,
  VoiceCommandAction,
} from './types/domain';

type WorkspaceTab = 'scripture' | 'hymnal' | 'playlists' | 'themes' | 'plugins';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('scripture');
  const [uiDark, setUiDark] = useState(true);
  const [forcedOffline, setForcedOffline] = useState(false);

  // Core Datasets
  const [verses, setVerses] = useState<BibleVerse[]>(() => buildBuiltInBibleVerses());
  const [hymns, setHymns] = useState<Hymn[]>(BUILT_IN_SDA_HYMNS);
  const [localTracks, setLocalTracks] = useState<LocalAudioTrack[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [themes, setThemes] = useState<StageTheme[]>(BUILT_IN_THEMES);
  const [activeTheme, setActiveTheme] = useState<StageTheme>(BUILT_IN_THEMES[0]);
  const [fontScale, setFontScale] = useState<number>(1.0);

  // Bible & Hymnal Search State
  const [availableVersions, setAvailableVersions] = useState<BibleVersionMeta[]>(BIBLE_VERSIONS);
  const [activeBibleVersion, setActiveBibleVersion] = useState<BibleLanguageCode>('en-nkjv');
  const [secondaryBibleVersion, setSecondaryBibleVersion] =
    useState<BibleLanguageCode | null>('tw-akuapem');
  const [dualLayout, setDualLayout] = useState<DualLanguageLayout>('side-by-side');
  const [bibleQuery, setBibleQuery] = useState('');
  const [filteredVerseIds, setFilteredVerseIds] = useState<string[] | null>(null);
  const [hymnQuery, setHymnQuery] = useState('');
  const [filteredHymnNumbers, setFilteredHymnNumbers] = useState<number[] | null>(null);
  const [hymnalLanguage, setHymnalLanguage] = useState<HymnalDisplayLanguage>('tw+en');
  const [aggreyFontStatus, setAggreyFontStatus] = useState<string>('Aggrey (Twi Unicode Default)');

  // Presentation Stage State
  const [activeVerseId, setActiveVerseId] = useState<string | null>('en-nkjv:jhn:3:16');
  const [activeHymnNumber, setActiveHymnNumber] = useState<number | null>(null);
  const [activeStanzaIdx, setActiveStanzaIdx] = useState<number>(0);
  const [presentationMode, setPresentationMode] = useState<'bible' | 'hymn'>('bible');
  const [isBlank, setIsBlank] = useState(false);
  const [lowerThirdText, setLowerThirdText] = useState<string | null>(null);
  const [isFullscreenStage, setIsFullscreenStage] = useState(false);
  const [autoFullscreenBible, setAutoFullscreenBible] = useState(true);
  const [scriptureQueueIds, setScriptureQueueIds] = useState<string[]>([]);

  const isProjectorWindow = useMemo(
    () => new URLSearchParams(window.location.search).get('projector') === '1',
    []
  );
  const [remoteProjectorSnapshot, setRemoteProjectorSnapshot] = useState<{
    slide: PresentationSlide;
    theme: StageTheme;
    fontScale: number;
    dualLayout: DualLanguageLayout;
    lowerThirdText: string | null;
    isBlank: boolean;
    audioTimeSec: number;
  } | null>(null);

  const {
    screens,
    selectedScreenId,
    selectScreen,
    detectDisplays,
    getTargetRawScreen,
    screenNotice,
  } = useDisplayScreens();

  // Audio, Plugins & Offline Vault
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() => audioEngine.getState());
  const [plugins, setPlugins] = useState<StudioPlugin[]>(() => pluginManager.getAll());
  const [offlinePacks, setOfflinePacks] = useState<OfflinePackStatus[]>([]);
  const [storageUsageMb, setStorageUsageMb] = useState<number>(0);
  const [syncProgress, setSyncProgress] = useState<{done: number; total: number} | null>(null);
  const [manualCommand, setManualCommand] = useState('');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceModalTab, setVoiceModalTab] = useState<'test' | 'tutorial' | 'debug'>('test');

  // Web Worker Multi-Threaded Search & Voice NLP
  const {searchHymns, searchBible, parseVoice} = useSearchWorker(hymns, verses, BIBLE_BOOKS);

  // Hydrate persisted IndexedDB state on startup (works 100% offline)
  useEffect(() => {
    const hydrate = async () => {
      const [
        savedTracks,
        savedPlaylists,
        savedCustomThemes,
        savedBible,
        savedCustomHymns,
        savedPacks,
        savedThemeId,
        savedOffline,
        savedHymnalLang,
        savedAggreyFontDataUrl,
        savedAggreyFontName,
        savedDualLayout,
        savedInternetBibles,
        savedAutoFullscreen,
        savedScriptureQueue,
        usageMb,
      ] = await Promise.all([
        offlineStore.getAllAudioTracks(),
        offlineStore.getAllPlaylists(),
        offlineStore.getAllCustomThemes(),
        offlineStore.getCustomBibleVerses(),
        offlineStore.getCustomHymns(),
        offlineStore.getOfflinePacks(),
        offlineStore.getSetting<string>('activeThemeId'),
        offlineStore.getSetting<boolean>('forcedOffline'),
        offlineStore.getSetting<HymnalDisplayLanguage>('hymnalLanguage'),
        offlineStore.getSetting<string>('aggreyFontDataUrl'),
        offlineStore.getSetting<string>('aggreyFontName'),
        offlineStore.getSetting<DualLanguageLayout>('dualLayout'),
        offlineStore.getSetting<BibleVersionMeta[]>('installedInternetBibles'),
        offlineStore.getSetting<boolean>('autoFullscreenBible'),
        offlineStore.getSetting<string[]>('scriptureQueueIds'),
        offlineStore.getEstimatedUsageMb(),
      ]);

      if (savedHymnalLang) setHymnalLanguage(savedHymnalLang);
      if (savedDualLayout) setDualLayout(savedDualLayout);
      if (savedAutoFullscreen !== null) setAutoFullscreenBible(savedAutoFullscreen);
      if (Array.isArray(savedScriptureQueue)) setScriptureQueueIds(savedScriptureQueue);
      if (savedInternetBibles && savedInternetBibles.length > 0) {
        setAvailableVersions([...BIBLE_VERSIONS, ...savedInternetBibles]);
      }
      if (savedAggreyFontDataUrl) {
        try {
          const face = new FontFace('Aggrey', `url(${savedAggreyFontDataUrl})`);
          const loaded = await face.load();
          document.fonts.add(loaded);
          setAggreyFontStatus(savedAggreyFontName || 'Aggrey (Custom Local Font)');
        } catch {
          // Fallback to system/Gentium Plus
        }
      }

      if (savedTracks.length > 0) setLocalTracks(savedTracks);
      if (savedPlaylists.length > 0) {
        setPlaylists(savedPlaylists);
      } else {
        const starterPlaylist: Playlist = {
          id: 'default-sabbath',
          name: 'Sabbath Worship Order',
          description: 'Opening, Scripture & Closing Hymns',
          hymnNumbers: [1, 100, 214, 530],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setPlaylists([starterPlaylist]);
        await offlineStore.savePlaylist(starterPlaylist);
      }

      if (savedCustomThemes.length > 0) {
        const merged = [...BUILT_IN_THEMES, ...savedCustomThemes];
        setThemes(merged);
        if (savedThemeId) {
          const found = merged.find((t) => t.id === savedThemeId);
          if (found) setActiveTheme(found);
        }
      } else if (savedThemeId) {
        const found = BUILT_IN_THEMES.find((t) => t.id === savedThemeId);
        if (found) setActiveTheme(found);
      }

      if (savedBible.length > 0) {
        setVerses((prev) => {
          const map = new Map(prev.map((v) => [v.id, v]));
          for (const v of savedBible) map.set(v.id, v);
          return Array.from(map.values());
        });
      }

      if (savedCustomHymns.length > 0) {
        setHymns((prev) => {
          const map = new Map(prev.map((h) => [h.number, h]));
          for (const h of savedCustomHymns) map.set(h.number, h);
          return Array.from(map.values());
        });
      }

      if (savedPacks.length > 0) {
        setOfflinePacks(savedPacks);
      } else {
        const initialPacks: OfflinePackStatus[] = [
          ...BIBLE_VERSIONS.map((bv) => ({
            id: `bible:${bv.code}`,
            label: bv.name,
            kind: 'bible' as const,
            itemCount: buildBuiltInBibleVerses().filter((v) => v.version === bv.code).length,
            sizeEstimateKb: 42,
            downloaded: true,
            updatedAt: Date.now(),
          })),
          {
            id: 'hymnal:sda',
            label: 'SDA Hymnal Core Lyrics & Index',
            kind: 'hymnal',
            itemCount: BUILT_IN_SDA_HYMNS.length,
            sizeEstimateKb: 64,
            downloaded: true,
            updatedAt: Date.now(),
          },
        ];
        setOfflinePacks(initialPacks);
        for (const p of initialPacks) await offlineStore.saveOfflinePack(p);
      }

      if (savedOffline !== null) setForcedOffline(savedOffline);
      setStorageUsageMb(usageMb);
    };

    void hydrate();
  }, []);

  // Sync Workspace Dark Class
  useEffect(() => {
    const root = document.documentElement;
    if (uiDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [uiDark]);

  // Listen to AudioEngine state updates
  useEffect(() => {
    const unsub = eventBus.on('audio:state', (next) => {
      setAudioState(next);
    });
    return unsub;
  }, []);

  // Worker search debounced triggers
  useEffect(() => {
    let cancelled = false;
    if (!hymnQuery.trim()) {
      setFilteredHymnNumbers(null);
      return;
    }
    void searchHymns(hymnQuery).then((nums) => {
      if (!cancelled) setFilteredHymnNumbers(nums);
    });
    return () => {
      cancelled = true;
    };
  }, [hymnQuery, searchHymns]);

  useEffect(() => {
    let cancelled = false;
    if (!bibleQuery.trim()) {
      setFilteredVerseIds(null);
      return;
    }
    void searchBible(bibleQuery, activeBibleVersion).then((ids) => {
      if (!cancelled) setFilteredVerseIds(ids);
    });
    return () => {
      cancelled = true;
    };
  }, [bibleQuery, activeBibleVersion, searchBible]);

  const dualLanguageEnabled = useMemo(
    () => plugins.find((p) => p.id === 'dual-language-bible')?.enabled ?? false,
    [plugins]
  );

  // Active Hymn & LRC resolution
  const activeHymn = useMemo(
    () => hymns.find((h) => h.number === activeHymnNumber) ?? null,
    [hymns, activeHymnNumber]
  );

  const activeHymnLrc = useMemo(() => {
    if (!activeHymn) return undefined;
    if (activeHymn.lrcLines && activeHymn.lrcLines.length > 0) return activeHymn.lrcLines;
    const track = localTracks.find((t) => t.hymnNumber === activeHymn.number);
    if (track?.lrcText) return parseLrcContent(track.lrcText);
    return undefined;
  }, [activeHymn, localTracks]);

  // Build current PresentationSlide
  const currentSlide: PresentationSlide = useMemo(() => {
    if (presentationMode === 'hymn' && activeHymn) {
      const twStanzas = activeHymn.twStanzas ?? [];
      const enStanzas = activeHymn.stanzas ?? [];
      const totalStanzas = Math.max(
        hymnalLanguage === 'en' ? enStanzas.length : twStanzas.length || enStanzas.length,
        1
      );
      const safeIdx = Math.min(activeStanzaIdx, totalStanzas - 1);

      const enStanza = enStanzas[safeIdx] ?? enStanzas[0];
      const twStanza = twStanzas[safeIdx] ?? twStanzas[0];

      if (hymnalLanguage === 'tw' && twStanza) {
        return {
          mode: 'hymn',
          title: `#${activeHymn.number} · ${activeHymn.twTitle ?? activeHymn.title}`,
          subtitle: `${twStanza.label} · Memeneda Akwanhwefo Nnwom`,
          bodyLines: twStanza.lines,
          activeStanzaIndex: safeIdx,
          totalStanzas,
          hymnNumber: activeHymn.number,
        };
      }

      if (hymnalLanguage === 'tw+en' && twStanza) {
        return {
          mode: 'hymn',
          title: `#${activeHymn.number} · ${activeHymn.twTitle ?? activeHymn.title}`,
          subtitle: `${twStanza.label} · ${activeHymn.title}`,
          primaryLanguageLabel: `Akuapem Twi — ${twStanza.label}`,
          bodyLines: twStanza.lines,
          secondaryLanguageLabel: enStanza ? `English — ${enStanza.label}` : undefined,
          secondaryBodyLines: enStanza?.lines,
          activeStanzaIndex: safeIdx,
          totalStanzas,
          hymnNumber: activeHymn.number,
        };
      }

      return {
        mode: 'hymn',
        title: `#${activeHymn.number} · ${activeHymn.title}`,
        subtitle: `${enStanza?.label ?? 'Hymn'} · ${activeHymn.category}`,
        bodyLines: enStanza?.lines ?? [''],
        activeStanzaIndex: safeIdx,
        totalStanzas: enStanzas.length,
        hymnNumber: activeHymn.number,
      };
    }

    const activeVerse =
      verses.find((v) => v.id === activeVerseId) ??
      verses.find((v) => v.version === activeBibleVersion) ??
      verses[0];

    const versionMeta = availableVersions.find((b) => b.code === activeVerse.version);
    let secondaryLines: string[] | undefined;
    let secondaryLabel: string | undefined;
    if (dualLanguageEnabled && secondaryBibleVersion && secondaryBibleVersion !== activeVerse.version) {
      const pair = verses.find(
        (v) =>
          v.version === secondaryBibleVersion &&
          v.bookId === activeVerse.bookId &&
          v.chapter === activeVerse.chapter &&
          v.verse === activeVerse.verse
      );
      if (pair) {
        secondaryLines = [pair.text];
        secondaryLabel = availableVersions.find((b) => b.code === secondaryBibleVersion)?.nativeName;
      }
    }

    return {
      mode: 'bible',
      title: `${activeVerse.bookName} ${activeVerse.chapter}:${activeVerse.verse}`,
      subtitle: versionMeta?.nativeName ?? 'Holy Scripture',
      primaryLanguageLabel: secondaryLines ? versionMeta?.nativeName : undefined,
      bodyLines: [activeVerse.text],
      secondaryLanguageLabel: secondaryLabel,
      secondaryBodyLines: secondaryLines,
      bibleRef: {
        version: activeVerse.version,
        bookId: activeVerse.bookId,
        chapter: activeVerse.chapter,
        verse: activeVerse.verse,
      },
    };
  }, [
    presentationMode,
    activeHymn,
    activeStanzaIdx,
    hymnalLanguage,
    verses,
    availableVersions,
    activeVerseId,
    activeBibleVersion,
    dualLanguageEnabled,
    secondaryBibleVersion,
  ]);

  // Run Plugin Slide & Audio Hooks
  const stepHymnStanzaRef = useRef((idx: number) => setActiveStanzaIdx(idx));
  stepHymnStanzaRef.current = (idx: number) => setActiveStanzaIdx(idx);

  useEffect(() => {
    const lowerThirdEnabled = plugins.find((p) => p.id === 'stage-lower-third')?.enabled ?? false;
    if (!lowerThirdEnabled) setLowerThirdText(null);
    pluginManager.runSlideHooks({
      slide: currentSlide,
      audio: audioState,
      setPadDucking: (f) => audioEngine.setPadDucking(f),
      setStageLowerThird: (t) => setLowerThirdText(t),
      stepHymnStanza: (idx) => stepHymnStanzaRef.current(idx),
    });
    eventBus.emit('presentation:changed', currentSlide);
  }, [currentSlide, plugins, audioState]);

  useEffect(() => {
    pluginManager.runAudioHooks({
      slide: currentSlide,
      audio: audioState,
      setPadDucking: (f) => audioEngine.setPadDucking(f),
      setStageLowerThird: (t) => setLowerThirdText(t),
      stepHymnStanza: (idx) => stepHymnStanzaRef.current(idx),
    });
  }, [audioState, currentSlide]);

  // Queued Multi-Text Scripture Navigation
  const queuedVerses = useMemo(() => {
    const verseMap = new Map(verses.map((v) => [v.id, v]));
    return scriptureQueueIds
      .map((id) => verseMap.get(id))
      .filter((v): v is BibleVerse => Boolean(v));
  }, [verses, scriptureQueueIds]);

  const activeQueueIndex = useMemo(
    () => (activeVerseId ? queuedVerses.findIndex((v) => v.id === activeVerseId) : -1),
    [queuedVerses, activeVerseId]
  );

  const persistScriptureQueue = useCallback((nextIds: string[]) => {
    setScriptureQueueIds(nextIds);
    void offlineStore.setSetting('scriptureQueueIds', nextIds);
  }, []);

  const handleToggleQueueVerse = useCallback(
    (verse: BibleVerse) => {
      const exists = scriptureQueueIds.includes(verse.id);
      const next = exists
        ? scriptureQueueIds.filter((id) => id !== verse.id)
        : [...scriptureQueueIds, verse.id];
      persistScriptureQueue(next);
    },
    [scriptureQueueIds, persistScriptureQueue]
  );

  const handleQueueVersesBatch = useCallback(
    (batch: BibleVerse[]) => {
      const existing = new Set(scriptureQueueIds);
      const merged = [...scriptureQueueIds];
      for (const v of batch) {
        if (!existing.has(v.id)) {
          existing.add(v.id);
          merged.push(v.id);
        }
      }
      persistScriptureQueue(merged);
    },
    [scriptureQueueIds, persistScriptureQueue]
  );

  const handleMoveQueueVerse = useCallback(
    (index: number, dir: -1 | 1) => {
      const nextIdx = index + dir;
      if (nextIdx < 0 || nextIdx >= scriptureQueueIds.length) return;
      const copy = [...scriptureQueueIds];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      persistScriptureQueue(copy);
    },
    [scriptureQueueIds, persistScriptureQueue]
  );

  const handleRemoveQueueVerse = useCallback(
    (index: number) => {
      const copy = scriptureQueueIds.filter((_, i) => i !== index);
      persistScriptureQueue(copy);
    },
    [scriptureQueueIds, persistScriptureQueue]
  );

  const handleClearQueue = useCallback(() => {
    persistScriptureQueue([]);
  }, [persistScriptureQueue]);

  // Present Helpers
  const presentVerse = useCallback(
    (verse: BibleVerse) => {
      setPresentationMode('bible');
      setActiveBibleVersion(verse.version);
      setActiveVerseId(verse.id);
      setIsBlank(false);
      if (autoFullscreenBible) {
        setIsFullscreenStage(true);
      }
    },
    [autoFullscreenBible]
  );

  const handlePresentQueue = useCallback(() => {
    if (queuedVerses.length === 0) return;
    const first = queuedVerses[0];
    setPresentationMode('bible');
    setActiveBibleVersion(first.version);
    setActiveVerseId(first.id);
    setIsBlank(false);
    setIsFullscreenStage(true);
  }, [queuedVerses]);

  const presentHymn = useCallback(
    async (hymn: Hymn, playAudio: boolean) => {
      setPresentationMode('hymn');
      setActiveHymnNumber(hymn.number);
      setActiveStanzaIdx(0);
      setIsBlank(false);

      if (playAudio) {
        const track = localTracks.find((t) => t.hymnNumber === hymn.number);
        if (track) {
          await audioEngine.playLocalTrack(track.id, hymn.number);
        } else {
          // Gentle offline chime cue when local audio isn't synced yet
          audioEngine.playTransitionChime();
        }
      }
    },
    [localTracks]
  );

  // Slide Next / Previous navigation (steps through opened Bible queue when active, otherwise sequential chapter verses)
  const handleNextSlide = useCallback(() => {
    if (presentationMode === 'hymn' && activeHymn) {
      const total =
        hymnalLanguage !== 'en' && activeHymn.twStanzas?.length
          ? activeHymn.twStanzas.length
          : activeHymn.stanzas.length;
      if (activeStanzaIdx < total - 1) {
        setActiveStanzaIdx((i) => i + 1);
      }
      return;
    }

    if (queuedVerses.length > 0 && activeQueueIndex >= 0) {
      if (activeQueueIndex < queuedVerses.length - 1) {
        const nextV = queuedVerses[activeQueueIndex + 1];
        setActiveBibleVersion(nextV.version);
        setActiveVerseId(nextV.id);
      }
      return;
    }

    const versionVerses = verses.filter((v) => v.version === activeBibleVersion);
    const idx = versionVerses.findIndex((v) => v.id === activeVerseId);
    if (idx >= 0 && idx < versionVerses.length - 1) {
      setActiveVerseId(versionVerses[idx + 1].id);
    }
  }, [
    presentationMode,
    activeHymn,
    activeStanzaIdx,
    hymnalLanguage,
    queuedVerses,
    activeQueueIndex,
    verses,
    activeBibleVersion,
    activeVerseId,
  ]);

  const handlePrevSlide = useCallback(() => {
    if (presentationMode === 'hymn' && activeHymn) {
      if (activeStanzaIdx > 0) {
        setActiveStanzaIdx((i) => i - 1);
      }
      return;
    }

    if (queuedVerses.length > 0 && activeQueueIndex >= 0) {
      if (activeQueueIndex > 0) {
        const prevV = queuedVerses[activeQueueIndex - 1];
        setActiveBibleVersion(prevV.version);
        setActiveVerseId(prevV.id);
      }
      return;
    }

    const versionVerses = verses.filter((v) => v.version === activeBibleVersion);
    const idx = versionVerses.findIndex((v) => v.id === activeVerseId);
    if (idx > 0) {
      setActiveVerseId(versionVerses[idx - 1].id);
    }
  }, [
    presentationMode,
    activeHymn,
    activeStanzaIdx,
    queuedVerses,
    activeQueueIndex,
    verses,
    activeBibleVersion,
    activeVerseId,
  ]);

  // Keyboard Navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') handleNextSlide();
      else if (e.key === 'ArrowLeft') handlePrevSlide();
      else if (e.key.toLowerCase() === 'b') setIsBlank((b) => !b);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNextSlide, handlePrevSlide]);

  // Voice Action Handler (instant stage presentation; hymns show lyrics without auto-playing audio)
  const handleVoiceAction = useCallback(
    (action: VoiceCommandAction) => {
      if (action.type === 'PRESENT_BIBLE' && action.bookId && action.chapter) {
        let targetVer = action.version ?? activeBibleVersion;
        if (
          targetVer === 'web:asna' &&
          !verses.some((v) => v.version === 'web:asna')
        ) {
          targetVer =
            availableVersions.find((v) => v.code.startsWith('web:as'))?.code ??
            'tw-akuapem';
        }
        const targetVerseNum = action.verse ?? 1;
        const exact =
          verses.find(
            (v) =>
              v.version === targetVer &&
              v.bookId === action.bookId &&
              v.chapter === action.chapter &&
              v.verse === targetVerseNum
          ) ??
          verses.find(
            (v) =>
              v.version === targetVer &&
              v.bookId === action.bookId &&
              v.chapter === action.chapter
          ) ??
          verses.find((v) => v.version === targetVer && v.bookId === action.bookId);

        if (exact) {
          presentVerse(exact);
          setActiveTab('scripture');
        }
        return;
      }

      if (action.type === 'PRESENT_HYMN' && action.hymnNumber) {
        const hymn = hymns.find((h) => h.number === action.hymnNumber);
        if (hymn) {
          void presentHymn(hymn, false);
          setActiveTab('hymnal');
        }
        return;
      }

      if (action.type === 'NEXT_SLIDE') handleNextSlide();
      else if (action.type === 'PREV_SLIDE') handlePrevSlide();
      else if (action.type === 'BLANK_STAGE') setIsBlank(true);
      else if (action.type === 'UNBLANK_STAGE') setIsBlank(false);
      else if (action.type === 'PAUSE_AUDIO') audioEngine.pause();
      else if (action.type === 'STOP_AUDIO') audioEngine.stop();
      else if (action.type === 'PLAY_AUDIO') audioEngine.togglePlayPause();
    },
    [
      activeBibleVersion,
      availableVersions,
      verses,
      hymns,
      presentVerse,
      presentHymn,
      handleNextSlide,
      handlePrevSlide,
    ]
  );

  const {
    isListening,
    isTestingVoice,
    voiceStatus,
    speechEngineStage,
    speechEngineMode,
    activeEngineLabel,
    changeSpeechEngineMode,
    whisperStatus,
    whisperProgress,
    preloadWhisperModel,
    isTranscribing,
    speechLocale,
    speechLangSetting,
    changeSpeechLangSetting,
    isSupported,
    interimTranscript,
    lastHeardText,
    lastAction,
    testHeardText,
    testAction,
    speechError,
    voiceLogs,
    clearVoiceLogs,
    toggleListening,
    toggleVoiceTest,
    transcribeNow,
    submitManualCommand,
    submitDryRunCommand,
    micDetectionState,
    micCount,
    audioInputDevices,
    selectedMicId,
    selectMicDevice,
    refreshMicrophones,
    micLevel,
    micPeakLevel,
  } = useVocalControl(activeBibleVersion, parseVoice, handleVoiceAction, forcedOffline);

  // BroadcastChannel + localStorage live sync for external ?projector=1 window
  useEffect(() => {
    if (isProjectorWindow) {
      try {
        const cached = localStorage.getItem('sanctuary-stage-snapshot');
        if (cached) {
          setRemoteProjectorSnapshot(JSON.parse(cached));
        }
      } catch {
        // ignore
      }
      if (typeof BroadcastChannel === 'undefined') return;
      const ch = new BroadcastChannel('sanctuary-stage-sync');
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'STAGE_SYNC' && ev.data.payload) {
          setRemoteProjectorSnapshot(ev.data.payload);
        }
      };
      return () => ch.close();
    }

    const payload = {
      slide: currentSlide,
      theme: activeTheme,
      fontScale,
      dualLayout,
      lowerThirdText,
      isBlank,
      audioTimeSec: audioState.currentTime,
    };
    try {
      localStorage.setItem('sanctuary-stage-snapshot', JSON.stringify(payload));
    } catch {
      // ignore quota
    }
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('sanctuary-stage-sync');
      ch.postMessage({type: 'STAGE_SYNC', payload});
      ch.close();
    }
  }, [
    isProjectorWindow,
    currentSlide,
    activeTheme,
    fontScale,
    dualLayout,
    lowerThirdText,
    isBlank,
    audioState.currentTime,
  ]);

  // Sync Local Folder Handlers
  const processSyncedFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setSyncProgress({done: 0, total: files.length});
    const report = await syncLocalFileList(files, hymns, (done, total) => {
      setSyncProgress({done, total});
    });
    const allTracks = await offlineStore.getAllAudioTracks();
    setLocalTracks(allTracks);
    if (report.newCustomHymns.length > 0) {
      setHymns((prev) => {
        const map = new Map(prev.map((h) => [h.number, h]));
        for (const h of report.newCustomHymns) map.set(h.number, h);
        return Array.from(map.values());
      });
    }
    setStorageUsageMb(await offlineStore.getEstimatedUsageMb());
    setSyncProgress(null);
    eventBus.emit('library:synced', {trackCount: allTracks.length});
  };

  const handleSyncFolderPicker = async () => {
    try {
      const files = await pickDirectoryViaFileSystemAPI();
      if (files) {
        await processSyncedFiles(files);
        return;
      }
    } catch {
      // User cancelled or File System Access API restricted inside iframe
    }
    // Trigger hidden directory input fallback if showDirectoryPicker unavailable/blocked
    const fallbackEl = document.createElement('input');
    fallbackEl.type = 'file';
    fallbackEl.multiple = true;
    (fallbackEl as HTMLInputElement & {webkitdirectory: boolean}).webkitdirectory = true;
    fallbackEl.onchange = () => {
      if (fallbackEl.files && fallbackEl.files.length > 0) {
        void processSyncedFiles(Array.from(fallbackEl.files));
      }
    };
    fallbackEl.click();
  };

  const handleClearLocalTracks = async () => {
    audioEngine.stop();
    await offlineStore.clearAllAudioTracks();
    setLocalTracks([]);
    setStorageUsageMb(await offlineStore.getEstimatedUsageMb());
  };

  // Playlist Actions
  const handleCreatePlaylist = async (name: string, description: string) => {
    const pl: Playlist = {
      id: `pl:${Date.now()}`,
      name,
      description,
      hymnNumbers: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setPlaylists((prev) => [...prev, pl]);
    await offlineStore.savePlaylist(pl);
  };

  const handleDeletePlaylist = async (id: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
    await offlineStore.deletePlaylist(id);
  };

  const handleAddHymnToPlaylist = async (playlistId: string, hymnNumber: number) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    const updated: Playlist = {
      ...target,
      hymnNumbers: [...target.hymnNumbers, hymnNumber],
      updatedAt: Date.now(),
    };
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    await offlineStore.savePlaylist(updated);
  };

  const handleMovePlaylistItem = async (playlistId: string, idx: number, dir: -1 | 1) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= target.hymnNumbers.length) return;
    const arr = [...target.hymnNumbers];
    [arr[idx], arr[nextIdx]] = [arr[nextIdx], arr[idx]];
    const updated = {...target, hymnNumbers: arr, updatedAt: Date.now()};
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    await offlineStore.savePlaylist(updated);
  };

  const handleRemovePlaylistItem = async (playlistId: string, idx: number) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    const arr = target.hymnNumbers.filter((_, i) => i !== idx);
    const updated = {...target, hymnNumbers: arr, updatedAt: Date.now()};
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    await offlineStore.savePlaylist(updated);
  };

  // Theme Actions
  const handleSelectTheme = async (theme: StageTheme) => {
    setActiveTheme(theme);
    await offlineStore.setSetting('activeThemeId', theme.id);
    eventBus.emit('theme:changed', theme);
  };

  const handleUpdateActiveScrim = async (scrimOpacity: number) => {
    const updated = {...activeTheme, scrimOpacity};
    setActiveTheme(updated);
    setThemes((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (updated.isCustom) await offlineStore.saveTheme(updated);
  };

  const handleUpdateActiveTextColor = async (textColor: string) => {
    const updated = {...activeTheme, textColor};
    setActiveTheme(updated);
    setThemes((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (updated.isCustom) await offlineStore.saveTheme(updated);
  };

  const handleImportInternetTheme = async (name: string, url: string) => {
    let finalUrl = url;
    let cachedOffline = false;
    try {
      const resp = await fetch(url);
      if (resp.ok) {
        const blob = await resp.blob();
        finalUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        });
        cachedOffline = true;
      }
    } catch {
      // If remote server denies CORS, preserve direct URL
    }

    const newTheme: StageTheme = {
      id: `custom:${Date.now()}`,
      name,
      type: 'image',
      imageUrl: finalUrl,
      textColor: '#faf8f5',
      accentColor: '#f59e0b',
      scrimOpacity: 0.55,
      isCustom: true,
      cachedOffline,
    };
    await offlineStore.saveTheme(newTheme);
    setThemes((prev) => [...prev, newTheme]);
    await handleSelectTheme(newTheme);
    setStorageUsageMb(await offlineStore.getEstimatedUsageMb());
  };

  const handleUploadLocalTheme = async (file: File) => {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
    const newTheme: StageTheme = {
      id: `custom:${Date.now()}`,
      name: file.name.replace(/\.[^/.]+$/, ''),
      type: 'image',
      imageUrl: dataUrl,
      textColor: '#faf8f5',
      accentColor: '#f59e0b',
      scrimOpacity: 0.55,
      isCustom: true,
      cachedOffline: true,
    };
    await offlineStore.saveTheme(newTheme);
    setThemes((prev) => [...prev, newTheme]);
    await handleSelectTheme(newTheme);
    setStorageUsageMb(await offlineStore.getEstimatedUsageMb());
  };

  const handleDeleteCustomTheme = async (id: string) => {
    await offlineStore.deleteTheme(id);
    setThemes((prev) => prev.filter((t) => t.id !== id));
    if (activeTheme.id === id) {
      await handleSelectTheme(BUILT_IN_THEMES[0]);
    }
  };

  // Custom JSON Bible Importer
  const handleImportCustomBible = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BibleVerse>[];
      if (!Array.isArray(parsed)) return;
      const valid: BibleVerse[] = parsed
        .filter((v) => v.bookId && v.chapter && v.verse && v.text)
        .map((v) => ({
          id: `${v.version ?? activeBibleVersion}:${v.bookId}:${v.chapter}:${v.verse}`,
          version: (v.version as BibleLanguageCode) ?? activeBibleVersion,
          bookId: String(v.bookId),
          bookName: String(v.bookName ?? v.bookId),
          chapter: Number(v.chapter),
          verse: Number(v.verse),
          text: String(v.text),
        }));
      if (valid.length > 0) {
        await offlineStore.saveCustomBibleVerses(valid);
        setVerses((prev) => {
          const map = new Map(prev.map((v) => [v.id, v]));
          for (const v of valid) map.set(v.id, v);
          return Array.from(map.values());
        });
      }
    } catch {
      // Ignore malformed JSON
    }
  };

  // Offline Pack Caching
  const handleDownloadPack = async (code: BibleLanguageCode) => {
    const versionVerses = verses.filter((v) => v.version === code);
    await offlineStore.saveCustomBibleVerses(versionVerses);
    const verMeta = BIBLE_VERSIONS.find((b) => b.code === code);
    const updatedPack: OfflinePackStatus = {
      id: `bible:${code}`,
      label: verMeta?.name ?? code,
      kind: 'bible',
      itemCount: versionVerses.length,
      sizeEstimateKb: Math.max(12, Math.round((JSON.stringify(versionVerses).length / 1024) * 10) / 10),
      downloaded: true,
      updatedAt: Date.now(),
    };
    await offlineStore.saveOfflinePack(updatedPack);
    setOfflinePacks((prev) => prev.map((p) => (p.id === updatedPack.id ? updatedPack : p)));
    setStorageUsageMb(await offlineStore.getEstimatedUsageMb());
  };

  const handleDownloadAllOffline = async () => {
    for (const bv of BIBLE_VERSIONS) {
      await handleDownloadPack(bv.code);
    }
    await offlineStore.saveCustomHymns(hymns);
    const hymnalPack: OfflinePackStatus = {
      id: 'hymnal:sda',
      label: 'SDA Hymnal Core Lyrics & Index',
      kind: 'hymnal',
      itemCount: hymns.length,
      sizeEstimateKb: Math.max(18, Math.round((JSON.stringify(hymns).length / 1024) * 10) / 10),
      downloaded: true,
      updatedAt: Date.now(),
    };
    await offlineStore.saveOfflinePack(hymnalPack);
    setOfflinePacks((prev) => prev.map((p) => (p.id === hymnalPack.id ? hymnalPack : p)));
    setStorageUsageMb(await offlineStore.getEstimatedUsageMb());
  };

  const handleTogglePlugin = (id: string, enabled: boolean) => {
    pluginManager.toggle(id, enabled);
    setPlugins(pluginManager.getAll());
  };

  const handleChangeDualLayout = async (layout: DualLanguageLayout) => {
    setDualLayout(layout);
    await offlineStore.setSetting('dualLayout', layout);
  };

  const handleDownloadInternetBible = async (
    entry: InternetBibleCatalogEntry,
    onProgress: (msg: string) => void
  ) => {
    const {meta, verses: downloadedVerses} = await downloadInternetBibleVersion(entry, onProgress);

    setAvailableVersions((prev) => {
      const filtered = prev.filter((v) => v.code !== meta.code);
      return [...filtered, meta];
    });

    setVerses((prev) => {
      const filtered = prev.filter((v) => v.version !== meta.code);
      return [...filtered, ...downloadedVerses];
    });

    const allPacks = await offlineStore.getOfflinePacks();
    setOfflinePacks(allPacks);
    setActiveBibleVersion(meta.code);
    const defaultVerse =
      downloadedVerses.find((v) => v.bookId === 'jhn' && v.chapter === 3 && v.verse === 16) ??
      downloadedVerses[0];
    if (defaultVerse) {
      setActiveVerseId(defaultVerse.id);
      setPresentationMode('bible');
    }
    setStorageUsageMb(await offlineStore.getEstimatedUsageMb());
  };

  const handleChangeHymnalLanguage = async (lang: HymnalDisplayLanguage) => {
    setHymnalLanguage(lang);
    await offlineStore.setSetting('hymnalLanguage', lang);
  };

  const handleUploadAggreyFont = async (file: File) => {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
    try {
      const face = new FontFace('Aggrey', `url(${dataUrl})`);
      const loaded = await face.load();
      document.fonts.add(loaded);
      await offlineStore.setSetting('aggreyFontDataUrl', dataUrl);
      await offlineStore.setSetting('aggreyFontName', file.name);
      setAggreyFontStatus(`${file.name} (Loaded Offline)`);
    } catch {
      setAggreyFontStatus('Aggrey (Fallback: Gentium Plus Twi)');
    }
  };

  const handleSaveHymnTwi = async (
    number: number,
    twTitle: string,
    twStanzas: HymnStanza[]
  ) => {
    let updatedTarget: Hymn | null = null;
    setHymns((prev) =>
      prev.map((h) => {
        if (h.number !== number) return h;
        updatedTarget = {...h, twTitle, twStanzas};
        return updatedTarget;
      })
    );
    if (updatedTarget) {
      await offlineStore.saveCustomHymn(updatedTarget);
    }
  };

  const handleRegisterCustomPlugin = (
    name: string,
    description: string,
    lowerThirdFormat: string
  ) => {
    const newPlugin: StudioPlugin = {
      id: `user-plugin:${Date.now()}`,
      name,
      description,
      version: '1.0.0',
      author: 'Studio Operator',
      category: 'stage',
      enabled: true,
      onSlideChange: (ctx) => {
        ctx.setStageLowerThird(lowerThirdFormat.replace('{title}', ctx.slide.title));
      },
    };
    pluginManager.register(newPlugin);
    setPlugins(pluginManager.getAll());
  };

  const activeTrackTitle = useMemo(() => {
    if (!audioState.activeTrackId) return null;
    const t = localTracks.find((tr) => tr.id === audioState.activeTrackId);
    return t ? (t.hymnNumber ? `#${t.hymnNumber} · ${t.title}` : t.title) : null;
  }, [audioState.activeTrackId, localTracks]);

  if (isProjectorWindow) {
    const snap = remoteProjectorSnapshot;
    return (
      <StageCanvas
        isProjectorWindow
        slide={snap?.slide ?? currentSlide}
        theme={snap?.theme ?? activeTheme}
        fontScale={snap?.fontScale ?? fontScale}
        dualLayout={snap?.dualLayout ?? dualLayout}
        onChangeDualLayout={() => undefined}
        lowerThirdText={snap?.lowerThirdText ?? lowerThirdText}
        audioTimeSec={snap?.audioTimeSec ?? 0}
        isBlank={snap?.isBlank ?? isBlank}
        onToggleBlank={() => undefined}
        onPrev={() => undefined}
        onNext={() => undefined}
        isFullscreenStage
        onSetFullscreenStage={() => undefined}
        autoFullscreenBible={false}
        onToggleAutoFullscreenBible={() => undefined}
        screens={screens}
        selectedScreenId={selectedScreenId}
        onSelectScreen={() => undefined}
        onDetectDisplays={async () => undefined}
        getTargetRawScreen={getTargetRawScreen}
        screenNotice={null}
        queuedVerses={[]}
        activeQueueIndex={-1}
        onPresentQueueItem={() => undefined}
      />
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-[#0c0f14] text-stone-900 dark:text-stone-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-stone-200 dark:border-stone-800 bg-white/80 dark:bg-[#0c0f14]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('scripture');
            }}
            className="font-display text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap shrink-0"
          >
            Sanctuary Presenter
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                ['scripture', 'Scripture'],
                ['hymnal', 'Hymnal'],
                ['playlists', 'Playlists'],
                ['themes', 'Themes'],
                ['plugins', 'Plugins'],
              ] as [WorkspaceTab, string][]
            ).map(([key, label]) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-amber-600 text-stone-900 dark:text-stone-100'
                      : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={toggleListening}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isListening
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-amber-600 hover:bg-amber-500 text-white'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-3.5 h-3.5" />
                  Stop Voice
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  Voice Control
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Strip (visible below md) */}
      <div className="md:hidden border-b border-stone-200 dark:border-stone-800 px-4 py-2 flex items-center gap-3 overflow-x-auto bg-white dark:bg-[#0c0f14]">
        {(
          [
            ['scripture', 'Scripture'],
            ['hymnal', 'Hymnal'],
            ['playlists', 'Playlists'],
            ['themes', 'Themes'],
            ['plugins', 'Plugins'],
          ] as [WorkspaceTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              activeTab === key
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Workspace Command & Utility Ribbon */}
      <div className="border-b border-stone-200 dark:border-stone-800 bg-stone-100/70 dark:bg-stone-900/40">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Vocal Command Input & Quick Spoken Triggers */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualCommand.trim()) {
                void submitManualCommand(manualCommand);
                setManualCommand('');
              }
            }}
            className="flex flex-1 min-w-[260px] items-center gap-2"
          >
            <input
              type="text"
              value={manualCommand}
              onChange={(e) => setManualCommand(e.target.value)}
              placeholder={
                isListening
                  ? interimTranscript || 'Listening for "John 3:16", "SDA Hymn 530", "Next stanza"...'
                  : 'Speak or type command: "John 3:16", "SDA Hymn 214", "Yohane 3 16", "Next"...'
              }
              className="flex-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 px-3 py-1.5 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
            <button
              type="submit"
              className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              Execute
            </button>
          </form>

          {/* Quick Vocal Samples + Studio Environment Switches */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void submitManualCommand('John 3:16')}
              className="text-xs text-stone-600 dark:text-stone-400 hover:text-amber-600 dark:hover:text-amber-400 px-1.5 py-1 cursor-pointer whitespace-nowrap"
            >
              "John 3:16"
            </button>
            <button
              type="button"
              onClick={() => void submitManualCommand('SDA Hymn 530')}
              className="text-xs text-stone-600 dark:text-stone-400 hover:text-amber-600 dark:hover:text-amber-400 px-1.5 py-1 cursor-pointer whitespace-nowrap"
            >
              "SDA Hymn 530"
            </button>
            <button
              type="button"
              onClick={() => void submitManualCommand('Yohane 3 16 twi')}
              className="text-xs text-stone-600 dark:text-stone-400 hover:text-amber-600 dark:hover:text-amber-400 px-1.5 py-1 cursor-pointer whitespace-nowrap"
            >
              "Yohane 3:16"
            </button>

            <span className="text-stone-300 dark:text-stone-700" aria-hidden="true">
              |
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Always-visible Microphone Detection Indicator */}
              <button
                type="button"
                onClick={() => void refreshMicrophones()}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  micDetectionState === 'detected'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : micDetectionState === 'permission-needed'
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : micDetectionState === 'checking'
                        ? 'border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                        : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                }`}
                title="Click to detect and verify microphone input devices"
              >
                {micDetectionState === 'detected' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : micDetectionState === 'checking' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {micDetectionState === 'detected'
                    ? `Mic Detected (${micCount})`
                    : micDetectionState === 'permission-needed'
                      ? 'Verify Mic'
                      : micDetectionState === 'checking'
                        ? 'Checking Mic'
                        : micDetectionState === 'denied'
                          ? 'Mic Blocked'
                          : 'No Mic Found'}
                </span>
              </button>

              <select
                value={selectedMicId}
                onChange={(e) => void selectMicDevice(e.target.value)}
                className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1.5 text-xs text-stone-700 dark:text-stone-200 max-w-[165px]"
                aria-label="Select microphone input"
                title="Select microphone input for Voice Control"
              >
                {audioInputDevices.map((mic) => (
                  <option key={mic.deviceId} value={mic.deviceId}>
                    {mic.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setVoiceModalTab('test');
                  setVoiceModalOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  isTestingVoice
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                {isTestingVoice ? 'Testing Voice...' : 'Test Voice'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setVoiceModalTab('tutorial');
                  setVoiceModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 px-2.5 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Tutorial
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !forcedOffline;
                setForcedOffline(next);
                void offlineStore.setSetting('forcedOffline', next);
                eventBus.emit('offline:changed', {offlineMode: next});
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                forcedOffline
                  ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              {forcedOffline ? 'Offline On' : 'Offline Mode'}
            </button>

            <button
              type="button"
              onClick={() => setUiDark((d) => !d)}
              className="inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 p-1.5 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              aria-label="Toggle studio dark/light theme"
            >
              {uiDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <PWAInstallButton />
          </div>
        </div>

        {(isListening || isTestingVoice || interimTranscript || lastHeardText || lastAction || speechError) && (
          <div className="max-w-[1440px] mx-auto px-6 pb-2.5 text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
              <span
                className={`font-semibold whitespace-nowrap ${
                  isTestingVoice
                    ? 'text-amber-600 dark:text-amber-400'
                    : voiceStatus === 'listening'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : voiceStatus === 'restarting'
                        ? 'text-amber-600 dark:text-amber-400'
                        : voiceStatus === 'error'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                {isTestingVoice
                  ? `Testing Mic & Voice (${speechLocale})`
                  : voiceStatus === 'listening'
                    ? `Listening Live (${speechLocale})`
                    : voiceStatus === 'restarting'
                      ? 'Reconnecting mic...'
                      : voiceStatus === 'error'
                        ? 'Mic Error'
                        : 'Voice Ready'}
              </span>

              {(isListening || isTestingVoice) && (
                <div
                  className="w-16 h-1.5 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden shrink-0"
                  title={`Microphone live signal (${micLevel}%)`}
                >
                  <div
                    className="h-full bg-emerald-500 transition-all duration-75"
                    style={{width: `${micLevel}%`}}
                  />
                </div>
              )}

              {isTranscribing ? (
                <span className="text-amber-700 dark:text-amber-300 font-medium truncate">
                  {interimTranscript || 'Transcribing spoken audio...'}
                </span>
              ) : interimTranscript ? (
                <span className="text-amber-700 dark:text-amber-300 font-medium truncate">
                  {activeEngineLabel !== 'browser-speech'
                    ? interimTranscript
                    : `Hearing live: "${interimTranscript}"`}
                </span>
              ) : null}

              {!isTranscribing && !interimTranscript && lastHeardText && (
                <span className="text-stone-700 dark:text-stone-200 truncate">
                  Heard: &ldquo;{lastHeardText}&rdquo;
                </span>
              )}

              {lastAction && (
                <span
                  className={
                    lastAction.type === 'UNKNOWN'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-stone-500 dark:text-stone-400'
                  }
                >
                  — {lastAction.summary}
                </span>
              )}

              {speechError && (
                <span className="text-red-600 dark:text-red-400 font-medium">
                  ({speechError})
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setVoiceModalTab('debug');
                setVoiceModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Terminal className="w-3 h-3" />
              Debug Log ({voiceLogs.length})
            </button>
          </div>
        )}
      </div>

      {/* Main Split-Screen Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center Control Workspace */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          {activeTab === 'scripture' && (
            <BiblePanel
              verses={verses}
              availableVersions={availableVersions}
              activeVersion={activeBibleVersion}
              secondaryVersion={secondaryBibleVersion}
              dualLanguageEnabled={dualLanguageEnabled}
              dualLayout={dualLayout}
              onChangeDualLayout={(l) => void handleChangeDualLayout(l)}
              onSelectVersion={setActiveBibleVersion}
              onSelectSecondaryVersion={setSecondaryBibleVersion}
              searchQuery={bibleQuery}
              onSearchQueryChange={setBibleQuery}
              filteredVerseIds={filteredVerseIds}
              activeVerseId={activeVerseId}
              onPresentVerse={presentVerse}
              queuedVerses={queuedVerses}
              onToggleQueueVerse={handleToggleQueueVerse}
              onQueueVersesBatch={handleQueueVersesBatch}
              onMoveQueueVerse={handleMoveQueueVerse}
              onRemoveQueueVerse={handleRemoveQueueVerse}
              onClearQueue={handleClearQueue}
              onPresentQueue={handlePresentQueue}
              offlinePacks={offlinePacks}
              onDownloadPack={(code) => void handleDownloadPack(code)}
              onDownloadInternetBible={handleDownloadInternetBible}
              onImportCustomBible={handleImportCustomBible}
            />
          )}

          {activeTab === 'hymnal' && (
            <HymnalPanel
              hymns={hymns}
              localTracks={localTracks}
              playlists={playlists}
              hymnalLanguage={hymnalLanguage}
              onChangeHymnalLanguage={(l) => void handleChangeHymnalLanguage(l)}
              aggreyFontStatus={aggreyFontStatus}
              onUploadAggreyFont={handleUploadAggreyFont}
              onSaveHymnTwi={handleSaveHymnTwi}
              searchQuery={hymnQuery}
              onSearchQueryChange={setHymnQuery}
              filteredHymnNumbers={filteredHymnNumbers}
              activeHymnNumber={activeHymnNumber}
              playingTrackId={audioState.activeTrackId}
              isPlaying={audioState.isPlaying}
              syncProgress={syncProgress}
              onSyncFolderDirectoryPicker={handleSyncFolderPicker}
              onSyncFallbackFiles={(fileList) => processSyncedFiles(Array.from(fileList))}
              onClearLocalTracks={handleClearLocalTracks}
              onPresentHymn={(h, play) => void presentHymn(h, play)}
              onAddHymnToPlaylist={(plId, num) => void handleAddHymnToPlaylist(plId, num)}
            />
          )}

          {activeTab === 'playlists' && (
            <PlaylistsPanel
              playlists={playlists}
              hymns={hymns}
              localTracks={localTracks}
              onCreatePlaylist={(n, d) => void handleCreatePlaylist(n, d)}
              onDeletePlaylist={(id) => void handleDeletePlaylist(id)}
              onMoveItem={(id, i, dir) => void handleMovePlaylistItem(id, i, dir)}
              onRemoveItem={(id, i) => void handleRemovePlaylistItem(id, i)}
              onPresentHymn={(h, play) => void presentHymn(h, play)}
            />
          )}

          {activeTab === 'themes' && (
            <ThemesPanel
              themes={themes}
              activeTheme={activeTheme}
              fontScale={fontScale}
              onSelectTheme={(t) => void handleSelectTheme(t)}
              onUpdateActiveScrim={(s) => void handleUpdateActiveScrim(s)}
              onUpdateActiveTextColor={(c) => void handleUpdateActiveTextColor(c)}
              onUpdateFontScale={setFontScale}
              onImportInternetTheme={handleImportInternetTheme}
              onUploadLocalTheme={handleUploadLocalTheme}
              onDeleteCustomTheme={(id) => void handleDeleteCustomTheme(id)}
            />
          )}

          {activeTab === 'plugins' && (
            <PluginsOfflinePanel
              plugins={plugins}
              onTogglePlugin={handleTogglePlugin}
              onRegisterCustomPlugin={handleRegisterCustomPlugin}
              offlinePacks={offlinePacks}
              onDownloadAllOffline={() => void handleDownloadAllOffline()}
              forcedOfflineMode={forcedOffline}
              onToggleForcedOffline={(val) => {
                setForcedOffline(val);
                void offlineStore.setSetting('forcedOffline', val);
              }}
              storageUsageMb={storageUsageMb}
            />
          )}
        </section>

        {/* Right Live Presentation Stage & Concurrent Audio Console */}
        <aside className="lg:col-span-5 flex flex-col gap-4 lg:sticky lg:top-22">
          <StageCanvas
            slide={currentSlide}
            theme={activeTheme}
            fontScale={fontScale}
            dualLayout={dualLayout}
            onChangeDualLayout={(l) => void handleChangeDualLayout(l)}
            lowerThirdText={lowerThirdText}
            lrcLines={activeHymnLrc}
            audioTimeSec={audioState.currentTime}
            isBlank={isBlank}
            onToggleBlank={() => setIsBlank((b) => !b)}
            onPrev={handlePrevSlide}
            onNext={handleNextSlide}
            stanzaLabels={
              presentationMode === 'hymn' && activeHymn
                ? (hymnalLanguage !== 'en' && activeHymn.twStanzas?.length
                    ? activeHymn.twStanzas
                    : activeHymn.stanzas
                  ).map((s) => s.label)
                : undefined
            }
            onSelectStanza={(idx) => setActiveStanzaIdx(idx)}
            isFullscreenStage={isFullscreenStage}
            onSetFullscreenStage={setIsFullscreenStage}
            autoFullscreenBible={autoFullscreenBible}
            onToggleAutoFullscreenBible={(val) => {
              setAutoFullscreenBible(val);
              void offlineStore.setSetting('autoFullscreenBible', val);
            }}
            screens={screens}
            selectedScreenId={selectedScreenId}
            onSelectScreen={selectScreen}
            onDetectDisplays={detectDisplays}
            getTargetRawScreen={getTargetRawScreen}
            screenNotice={screenNotice}
            queuedVerses={queuedVerses}
            activeQueueIndex={activeQueueIndex}
            onPresentQueueItem={presentVerse}
          />

          <AudioMixerDeck audioState={audioState} activeTrackTitle={activeTrackTitle} />
        </aside>
      </main>

      <VoiceControlModal
        isOpen={voiceModalOpen}
        initialTab={voiceModalTab}
        onClose={() => setVoiceModalOpen(false)}
        isListening={isListening}
        isTestingVoice={isTestingVoice}
        voiceStatus={voiceStatus}
        speechEngineStage={speechEngineStage}
        speechEngineMode={speechEngineMode}
        activeEngineLabel={activeEngineLabel}
        whisperStatus={whisperStatus}
        whisperProgress={whisperProgress}
        onPreloadWhisper={preloadWhisperModel}
        isTranscribing={isTranscribing}
        onChangeSpeechEngineMode={changeSpeechEngineMode}
        onTranscribeNow={transcribeNow}
        speechLocale={speechLocale}
        speechLangSetting={speechLangSetting}
        onChangeSpeechLang={changeSpeechLangSetting}
        isSupported={isSupported}
        interimTranscript={interimTranscript}
        lastHeardText={lastHeardText}
        lastAction={lastAction}
        testHeardText={testHeardText}
        testAction={testAction}
        speechError={speechError}
        voiceLogs={voiceLogs}
        micDetectionState={micDetectionState}
        micCount={micCount}
        audioInputDevices={audioInputDevices}
        selectedMicId={selectedMicId}
        micLevel={micLevel}
        micPeakLevel={micPeakLevel}
        onSelectMic={(id) => void selectMicDevice(id)}
        onRefreshMics={() => void refreshMicrophones()}
        onToggleListening={() => void toggleListening()}
        onToggleVoiceTest={() => void toggleVoiceTest()}
        onRunCommand={submitManualCommand}
        onRunDryTestCommand={submitDryRunCommand}
        onApplyTestActionToStage={handleVoiceAction}
        onClearLogs={clearVoiceLogs}
      />

      <OfflineIndicator forcedOffline={forcedOffline} />
    </div>
  );
}
