export type BuiltInBibleCode = 'en-nkjv' | 'de-luther' | 'nl-be' | 'tw-akuapem';
export type BibleLanguageCode = BuiltInBibleCode | (string & {});

export type DualLanguageLayout = 'side-by-side' | 'stacked';

export interface BibleVersionMeta {
  code: BibleLanguageCode;
  name: string;
  nativeName: string;
  languageLabel: string;
  regionLabel: string;
  copyright: string;
  isDownloaded?: boolean;
  verseCount?: number;
}

export interface InternetBibleCatalogEntry {
  abbreviation: string;
  translation: string;
  lang: string;
  language: string;
  description?: string;
  sourceType?: 'getbible' | 'beblia-xml';
  sourceUrl?: string;
  fallbackUrl?: string;
}

export interface VoiceDebugEntry {
  id: string;
  timestamp: number;
  transcript: string;
  actionType: string;
  summary: string;
  recognized: boolean;
  confidence: number;
}

export interface ScreenDisplayOption {
  id: string;
  label: string;
  width: number;
  height: number;
  left: number;
  top: number;
  isPrimary: boolean;
  isInternal: boolean;
}

export interface MicrophoneDeviceOption {
  deviceId: string;
  label: string;
  isDefault: boolean;
}

export interface BibleVerse {
  id: string;
  version: BibleLanguageCode;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface BibleBook {
  nr: number;
  id: string;
  englishName: string;
  names: Record<BuiltInBibleCode, string>;
  aliases: string[];
  chapters: number;
}

export interface HymnStanza {
  label: string; // e.g., "Verse 1", "Refrain"
  isRefrain?: boolean;
  lines: string[];
  timestampSec?: number;
}

export interface LrcLine {
  timeSec: number;
  text: string;
}

export type HymnalDisplayLanguage = 'tw+en' | 'tw' | 'en';

export interface Hymn {
  number: number;
  title: string;
  twTitle?: string;
  tune?: string;
  category: string;
  keySignature?: string;
  bpm?: number;
  stanzas: HymnStanza[];
  twStanzas?: HymnStanza[];
  lrcLines?: LrcLine[];
}

export interface LocalAudioTrack {
  id: string;
  hymnNumber: number | null;
  title: string;
  fileName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  lrcText?: string;
  syncedAt: number;
  hasOfflineBlob: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  hymnNumbers: number[];
  createdAt: number;
  updatedAt: number;
}

export interface StageTheme {
  id: string;
  name: string;
  type: 'image' | 'gradient';
  imageUrl?: string;
  gradientCss?: string;
  textColor: string;
  accentColor: string;
  scrimOpacity: number; // 0 to 0.9
  isCustom?: boolean;
  cachedOffline?: boolean;
}

export type PresentationMode = 'bible' | 'hymn' | 'blank';

export interface PresentationSlide {
  mode: PresentationMode;
  title: string;
  subtitle: string;
  primaryLanguageLabel?: string;
  bodyLines: string[];
  secondaryLanguageLabel?: string;
  secondaryBodyLines?: string[];
  activeStanzaIndex?: number;
  totalStanzas?: number;
  bibleRef?: {
    version: BibleLanguageCode;
    bookId: string;
    chapter: number;
    verse: number;
  };
  hymnNumber?: number;
}

export interface AudioPlaybackState {
  activeHymnNumber: number | null;
  activeTrackId: string | null;
  activeDeck: 'A' | 'B';
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  padEnabled: boolean;
  padKey: string;
  padVolume: number;
  eqBassDb: number;
  eqTrebleDb: number;
  crossfadeSec: number;
  concurrentStreamsCount: number;
}

export interface VoiceCommandAction {
  type:
    | 'PRESENT_BIBLE'
    | 'PRESENT_HYMN'
    | 'NEXT_SLIDE'
    | 'PREV_SLIDE'
    | 'PLAY_AUDIO'
    | 'PAUSE_AUDIO'
    | 'STOP_AUDIO'
    | 'BLANK_STAGE'
    | 'UNBLANK_STAGE'
    | 'UNKNOWN';
  rawTranscript: string;
  confidence: number;
  bookId?: string;
  chapter?: number;
  verse?: number;
  version?: BibleLanguageCode;
  hymnNumber?: number;
  autoPlayAudio?: boolean;
  summary: string;
}

export interface PluginContext {
  slide: PresentationSlide;
  audio: AudioPlaybackState;
  setPadDucking: (factor: number) => void;
  setStageLowerThird: (text: string | null) => void;
  stepHymnStanza: (index: number) => void;
}

export interface StudioPlugin {
  id: string;
  name: string;
  description: string;
  version: string;
  author: string;
  enabled: boolean;
  category: 'audio' | 'stage' | 'voice' | 'scripture';
  onSlideChange?: (ctx: PluginContext) => void;
  onAudioTick?: (ctx: PluginContext) => void;
  onVoiceTranscript?: (transcript: string) => void;
}

export interface OfflinePackStatus {
  id: string;
  label: string;
  kind: 'bible' | 'hymnal';
  itemCount: number;
  sizeEstimateKb: number;
  downloaded: boolean;
  updatedAt: number;
}
