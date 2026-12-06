import React, {useEffect, useState} from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Mic,
  MicOff,
  Music,
  Play,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Square,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveEngineLabel,
  MicDetectionState,
  SpeechEngineMode,
  SpeechEngineStage,
  SpeechRecognitionLanguage,
  VoiceListenerStatus,
  WhisperModelStatus,
} from '../hooks/useVocalControl';
import {
  MicrophoneDeviceOption,
  VoiceCommandAction,
  VoiceDebugEntry,
} from '../types/domain';

interface VoiceControlModalProps {
  isOpen: boolean;
  initialTab?: 'test' | 'tutorial' | 'debug';
  onClose: () => void;
  isListening: boolean;
  isTestingVoice: boolean;
  voiceStatus: VoiceListenerStatus;
  speechEngineStage: SpeechEngineStage;
  speechEngineMode: SpeechEngineMode;
  activeEngineLabel: ActiveEngineLabel;
  whisperStatus: WhisperModelStatus;
  whisperProgress: number | null;
  onPreloadWhisper: () => void;
  isTranscribing: boolean;
  onChangeSpeechEngineMode: (mode: SpeechEngineMode) => void;
  onTranscribeNow: () => void;
  speechLocale: string;
  speechLangSetting: SpeechRecognitionLanguage;
  onChangeSpeechLang: (lang: SpeechRecognitionLanguage) => void;
  isSupported: boolean;
  interimTranscript: string;
  lastHeardText: string;
  lastAction: VoiceCommandAction | null;
  testHeardText: string;
  testAction: VoiceCommandAction | null;
  speechError: string | null;
  voiceLogs: VoiceDebugEntry[];
  micDetectionState: MicDetectionState;
  micCount: number;
  audioInputDevices: MicrophoneDeviceOption[];
  selectedMicId: string;
  micLevel: number;
  micPeakLevel: number;
  onSelectMic: (deviceId: string) => void;
  onRefreshMics: () => void;
  onToggleListening: () => void;
  onToggleVoiceTest: () => void;
  onRunCommand: (command: string) => Promise<void>;
  onRunDryTestCommand: (command: string) => Promise<void>;
  onApplyTestActionToStage: (action: VoiceCommandAction) => void;
  onClearLogs: () => void;
}

interface SampleCommand {
  phrase: string;
  effect: string;
}

const BIBLE_SAMPLES: SampleCommand[] = [
  {phrase: 'John 3:16', effect: 'Opens John 3:16 in active Bible version'},
  {phrase: 'Asante Twi John 3:16', effect: 'Switches to Asante Twi and presents John 3:16'},
  {phrase: 'Yohane 3 16', effect: 'Matches Akan/Twi book name directly'},
  {phrase: 'Psalm 23 verse 1', effect: 'Opens Psalm 23:1 using spoken "verse"'},
  {phrase: 'German Romans 8 verse 28', effect: 'Switches to German Luther and opens Romans 8:28'},
  {phrase: 'Dutch John 3 verse 16', effect: 'Switches to Belgian Dutch and opens John 3:16'},
];

const HYMN_SAMPLES: SampleCommand[] = [
  {phrase: 'SDA Hymn 530', effect: 'Shows Hymn #530 lyrics only (no auto-play audio)'},
  {phrase: 'Hymn 214', effect: 'Shows Hymn #214 lyrics in Aggrey Twi/English'},
  {phrase: 'Hymn 1', effect: 'Shows SDA Hymn #1 ("Praise to the Lord") lyrics'},
  {phrase: 'Wo Nokwaredi So', effect: 'Matches Twi hymn title directly'},
];

const STAGE_SAMPLES: SampleCommand[] = [
  {phrase: 'Next passage', effect: 'Moves to next queued Bible text or verse'},
  {phrase: 'Previous passage', effect: 'Steps back to previous Bible text or stanza'},
  {phrase: 'Blank screen', effect: 'Blanks the presentation stage'},
  {phrase: 'Show stage', effect: 'Restores stage output from blank screen'},
  {phrase: 'Play audio', effect: 'Starts hymn audio manually when choir is ready'},
  {phrase: 'Pause', effect: 'Pauses active hymn playback'},
];

function getDetectionSummary(state: MicDetectionState, count: number) {
  switch (state) {
    case 'detected':
      return {
        label: `Microphone Detected (${count} input${count === 1 ? '' : 's'})`,
        tone: 'text-emerald-600 dark:text-emerald-400',
        borderTone: 'border-emerald-500/40 bg-emerald-500/10',
      };
    case 'permission-needed':
      return {
        label: `Mic Hardware Found (${count}) — Permission Needed to Verify`,
        tone: 'text-amber-600 dark:text-amber-400',
        borderTone: 'border-amber-500/40 bg-amber-500/10',
      };
    case 'denied':
      return {
        label: 'Microphone Permission Blocked',
        tone: 'text-red-600 dark:text-red-400',
        borderTone: 'border-red-500/40 bg-red-500/10',
      };
    case 'unavailable':
      return {
        label: 'No Microphone Input Detected',
        tone: 'text-red-600 dark:text-red-400',
        borderTone: 'border-red-500/40 bg-red-500/10',
      };
    default:
      return {
        label: 'Checking Microphone Hardware...',
        tone: 'text-stone-600 dark:text-stone-300',
        borderTone: 'border-stone-300 dark:border-stone-700 bg-stone-100 dark:bg-stone-800/50',
      };
  }
}

function formatEngineStage(stage: SpeechEngineStage): string {
  switch (stage) {
    case 'starting':
      return 'Starting Speech Engine...';
    case 'listening':
      return 'Speech Engine Ready';
    case 'audio-active':
      return 'Receiving Mic Audio — Speak Clearly';
    case 'speech-detected':
      return 'Voice Detected — Capturing Phrase...';
    case 'transcribing':
      return 'Transcribing Spoken Audio...';
    case 'text-received':
      return 'Transcript Text Received';
    case 'error':
      return 'Speech Engine Error';
    default:
      return 'Idle';
  }
}

export const VoiceControlModal: React.FC<VoiceControlModalProps> = ({
  isOpen,
  initialTab = 'test',
  onClose,
  isListening,
  isTestingVoice,
  voiceStatus,
  speechEngineStage,
  speechEngineMode,
  activeEngineLabel,
  whisperStatus,
  whisperProgress,
  onPreloadWhisper,
  isTranscribing,
  onChangeSpeechEngineMode,
  onTranscribeNow,
  speechLocale,
  speechLangSetting,
  onChangeSpeechLang,
  isSupported,
  interimTranscript,
  lastHeardText,
  lastAction,
  testHeardText,
  testAction,
  speechError,
  voiceLogs,
  micDetectionState,
  micCount,
  audioInputDevices,
  selectedMicId,
  micLevel,
  micPeakLevel,
  onSelectMic,
  onRefreshMics,
  onToggleListening,
  onToggleVoiceTest,
  onRunCommand,
  onRunDryTestCommand,
  onApplyTestActionToStage,
  onClearLogs,
}) => {
  const [tab, setTab] = useState<'test' | 'tutorial' | 'debug'>(initialTab);
  const [testInput, setTestInput] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const detection = getDetectionSummary(micDetectionState, micCount);
  const selectedMicLabel =
    audioInputDevices.find((m) => m.deviceId === selectedMicId)?.label ??
    'System Default Microphone';

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'});
  };

  const renderSampleGroup = (
    title: string,
    Icon: React.ComponentType<{className?: string}>,
    items: SampleCommand[],
    dryRunOnly: boolean
  ) => (
    <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 p-4 flex flex-col gap-2.5">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
        {title}
      </h4>
      <div className="divide-y divide-stone-200 dark:divide-stone-800">
        {items.map((item) => (
          <div
            key={item.phrase}
            className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                &ldquo;{item.phrase}&rdquo;
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">{item.effect}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                void (dryRunOnly ? onRunDryTestCommand(item.phrase) : onRunCommand(item.phrase))
              }
              className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-800 dark:text-stone-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Play className="w-3 h-3" />
              {dryRunOnly ? 'Test' : 'Try Live'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  const visibleTestSpeech = interimTranscript || testHeardText || lastHeardText;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-guide-title"
    >
      <div className="w-full max-w-4xl max-h-[90vh] rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#11161f] text-stone-900 dark:text-stone-100 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h2 id="voice-guide-title" className="text-base font-semibold">
                Voice Control Setup, Pre-Service Test & Debugger
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Verify microphone detection, test spoken commands safely before stage use, and inspect live recognition.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleListening}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isListening
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-amber-600 hover:bg-amber-500 text-white'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-3.5 h-3.5" />
                  Stop Live Voice
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  Go Live with Voice
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-200 dark:border-stone-700 p-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              aria-label="Close voice setup and debugger"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Microphone Detection Status + Input & Language Selectors */}
        <div className="px-5 py-3 bg-stone-100/70 dark:bg-stone-900/60 border-b border-stone-200 dark:border-stone-800 flex flex-col gap-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 font-semibold ${detection.borderTone} ${detection.tone}`}>
              {micDetectionState === 'detected' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : micDetectionState === 'checking' ? (
                <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{detection.label}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[230px] justify-end">
              <label
                htmlFor="modal-mic-select"
                className="font-semibold text-stone-700 dark:text-stone-300 whitespace-nowrap"
              >
                Mic:
              </label>
              <select
                id="modal-mic-select"
                value={selectedMicId}
                onChange={(e) => onSelectMic(e.target.value)}
                className="flex-1 min-w-[160px] max-w-[220px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-stone-100"
              >
                {audioInputDevices.map((mic) => (
                  <option key={mic.deviceId} value={mic.deviceId}>
                    {mic.label}
                  </option>
                ))}
              </select>

              <label
                htmlFor="modal-speech-engine"
                className="font-semibold text-stone-700 dark:text-stone-300 whitespace-nowrap"
              >
                Engine:
              </label>
              <select
                id="modal-speech-engine"
                value={speechEngineMode}
                onChange={(e) => onChangeSpeechEngineMode(e.target.value as SpeechEngineMode)}
                className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-2 py-1.5 text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="auto">Auto (Server + Free Local Failover)</option>
                <option value="local-whisper">Local Whisper (Free · No API Key · Offline)</option>
                <option value="mic-stream">Server Mic Stream (Cloud)</option>
                <option value="browser-speech">Browser Speech API</option>
              </select>

              <label
                htmlFor="modal-speech-lang"
                className="font-semibold text-stone-700 dark:text-stone-300 whitespace-nowrap"
              >
                Lang:
              </label>
              <select
                id="modal-speech-lang"
                value={speechLangSetting}
                onChange={(e) => onChangeSpeechLang(e.target.value as SpeechRecognitionLanguage)}
                className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-2 py-1.5 text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="auto">Auto (en-US / DE / NL)</option>
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
                <option value="en-GH">English (Ghana)</option>
                <option value="de-DE">German (DE)</option>
                <option value="nl-BE">Dutch (BE)</option>
              </select>

              <button
                type="button"
                onClick={onRefreshMics}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3 h-3" />
                Detect Mics
              </button>
            </div>
          </div>
        </div>

        {/* Status & Sub-Tab Navigation */}
        <div className="px-5 py-2.5 bg-stone-50 dark:bg-stone-950/70 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
            <span className="font-semibold text-stone-700 dark:text-stone-300 whitespace-nowrap">
              Mode:{' '}
              <span
                className={
                  isTestingVoice
                    ? 'text-amber-600 dark:text-amber-400'
                    : voiceStatus === 'listening'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : voiceStatus === 'restarting'
                        ? 'text-amber-600 dark:text-amber-400'
                        : voiceStatus === 'error'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-stone-500'
                }
              >
                {isTestingVoice
                  ? 'Pre-Service Test (Stage Safe)'
                  : voiceStatus === 'listening'
                    ? 'Live Stage Listening'
                    : voiceStatus === 'restarting'
                      ? 'Reconnecting...'
                      : voiceStatus === 'error'
                        ? 'Attention Needed'
                        : 'Idle'}
              </span>
            </span>
            <span className="text-stone-400" aria-hidden="true">
              ·
            </span>
            <span className="text-stone-600 dark:text-stone-400">
              {activeEngineLabel === 'local-whisper'
                ? 'Local Whisper (Free · Offline)'
                : activeEngineLabel === 'mic-stream'
                  ? 'Server Mic Stream'
                  : 'Browser Speech'}
              : <strong>{formatEngineStage(speechEngineStage)}</strong> ({speechLocale})
            </span>
          </div>

          <div className="flex items-center p-0.5 rounded-lg bg-stone-200/70 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shrink-0">
            <button
              type="button"
              onClick={() => setTab('test')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                tab === 'test'
                  ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              <FlaskConical className="w-3 h-3" />
              Test Voice & Mic
            </button>
            <button
              type="button"
              onClick={() => setTab('tutorial')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                tab === 'tutorial'
                  ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              Tutorial Guide
            </button>
            <button
              type="button"
              onClick={() => setTab('debug')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                tab === 'debug'
                  ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              <Terminal className="w-3 h-3" />
              Live Debug Log ({voiceLogs.length})
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {!isSupported && activeEngineLabel === 'browser-speech' && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              Browser Web Speech API is unavailable here. Switch Engine above to <strong>Mic Stream (Selected Mic)</strong> to transcribe spoken commands directly from your microphone.
            </div>
          )}

          {(activeEngineLabel === 'local-whisper' || whisperStatus !== 'idle') && (
            <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/60 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3">
              <span className="text-stone-700 dark:text-stone-300">
                {whisperStatus === 'ready'
                  ? 'Local Whisper (Quantized ONNX) ready — 100% free, zero API key, works offline.'
                  : whisperStatus === 'loading'
                    ? `Downloading & caching Local Whisper model in browser (${whisperProgress ?? 0}%)...`
                    : whisperStatus === 'error'
                      ? 'Could not load Local Whisper model. Check internet for first download or pick another engine.'
                      : 'Local Whisper (no API key) downloads ~45 MB once and runs offline inside your browser.'}
              </span>
              {whisperStatus !== 'ready' && (
                <button
                  type="button"
                  onClick={onPreloadWhisper}
                  disabled={whisperStatus === 'loading'}
                  className="rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {whisperStatus === 'loading' ? 'Loading...' : 'Preload Offline Model'}
                </button>
              )}
            </div>
          )}

          {speechError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{speechError}</span>
            </div>
          )}

          {tab === 'test' && (
            <div className="flex flex-col gap-4">
              {/* Stage-Safe Pre-Service Microphone & Speech Test Card */}
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/10 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <Radio className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      Pre-Service Voice Control Test (Stage Safe)
                    </h3>
                    <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                      Speak into <strong>{selectedMicLabel}</strong> ({speechLocale}) and pause ~1s, or click <strong>Transcribe Now</strong> to see recognized text immediately.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isTestingVoice && activeEngineLabel !== 'browser-speech' && (
                      <button
                        type="button"
                        onClick={onTranscribeNow}
                        disabled={isTranscribing}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-60 px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isTranscribing ? 'animate-spin' : ''}`} />
                        {isTranscribing ? 'Transcribing...' : 'Transcribe Now'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onToggleVoiceTest}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        isTestingVoice
                          ? 'bg-red-600 hover:bg-red-500 text-white'
                          : 'bg-amber-600 hover:bg-amber-500 text-white'
                      }`}
                    >
                      {isTestingVoice ? (
                        <>
                          <Square className="w-3.5 h-3.5" />
                          Stop Mic & Voice Test
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          Start Mic & Voice Test
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Live Microphone Signal Meter + Peak Confirmation */}
                <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 p-3 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-stone-700 dark:text-stone-300">
                      Microphone Audio Signal ({selectedMicLabel})
                    </span>
                    <span className="font-mono-tabular text-stone-600 dark:text-stone-300">
                      {isTestingVoice || isListening
                        ? micPeakLevel >= 5
                          ? `Signal Confirmed · Live ${micLevel}% · Peak ${micPeakLevel}%`
                          : `Listening for sound... (${micLevel}%)`
                        : 'Click "Start Mic & Voice Test" and speak to check mic level'}
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${
                        micLevel > 65
                          ? 'bg-amber-500'
                          : micLevel > 3
                            ? 'bg-emerald-500'
                            : 'bg-stone-400'
                      }`}
                      style={{width: `${micLevel}%`}}
                    />
                  </div>
                </div>

                {/* Live Dry-Run Recognition Result Box */}
                <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 p-3.5 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-stone-700 dark:text-stone-300">
                      Live Speech-to-Text Output ({formatEngineStage(speechEngineStage)})
                    </span>
                    {testAction && testAction.type !== 'UNKNOWN' && (
                      <button
                        type="button"
                        onClick={() => onApplyTestActionToStage(testAction)}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 text-xs font-medium cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Send Result to Live Stage
                      </button>
                    )}
                  </div>

                  <p className="text-base font-medium text-stone-900 dark:text-stone-100 min-h-[24px]">
                    {isTranscribing
                      ? interimTranscript || 'Transcribing spoken audio...'
                      : interimTranscript
                        ? activeEngineLabel !== 'browser-speech'
                          ? interimTranscript
                          : `Hearing live: "${interimTranscript}"`
                        : visibleTestSpeech
                          ? `Heard: "${visibleTestSpeech}"`
                          : isTestingVoice
                            ? 'Microphone & speech engine active — speak "John 3:16" or "SDA Hymn 530" and pause briefly...'
                            : 'Click "Start Mic & Voice Test" above and speak to see recognized text appear here.'}
                  </p>

                  {testAction && (
                    <div className="flex items-center gap-2 text-xs">
                      {testAction.type !== 'UNKNOWN' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                      )}
                      <span
                        className={
                          testAction.type !== 'UNKNOWN'
                            ? 'text-emerald-700 dark:text-emerald-300 font-medium'
                            : 'text-amber-700 dark:text-amber-300 font-medium'
                        }
                      >
                        {testAction.type !== 'UNKNOWN'
                          ? `Ready for stage: ${testAction.summary} (${Math.round(testAction.confidence * 100)}% confidence)`
                          : testAction.summary}
                      </span>
                    </div>
                  )}
                </div>

                {/* Typed Dry-Run Simulator */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (testInput.trim()) {
                      void onRunDryTestCommand(testInput);
                      setTestInput('');
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={testInput}
                    onChange={(e) => setTestInput(e.target.value)}
                    placeholder='Type any phrase to dry-test parsing (e.g. "Asante Twi John 3:16", "SDA Hymn 530")...'
                    className="flex-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Dry-Run Parse
                  </button>
                </form>
              </div>

              {/* Recent Heard History inside Test View */}
              {voiceLogs.length > 0 && (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/40 divide-y divide-stone-200 dark:divide-stone-800">
                  {voiceLogs.slice(0, 5).map((entry) => (
                    <div key={entry.id} className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
                      <span className="truncate">
                        <strong>&ldquo;{entry.transcript}&rdquo;</strong> — {entry.summary}
                      </span>
                      <span className="font-mono-tabular text-stone-400 shrink-0">
                        {formatTime(entry.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* 1-Click Dry-Run Command Checks */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {renderSampleGroup('Test Bible Commands (Dry Run)', BookOpen, BIBLE_SAMPLES.slice(0, 4), true)}
                {renderSampleGroup('Test Hymn & Stage Commands (Dry Run)', Music, [...HYMN_SAMPLES.slice(0, 2), ...STAGE_SAMPLES.slice(0, 2)], true)}
              </div>
            </div>
          )}

          {tab === 'tutorial' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4">
                  <p className="text-xs font-mono-tabular font-semibold text-amber-600 dark:text-amber-400 mb-1">
                    STEP 1
                  </p>
                  <h3 className="text-sm font-semibold mb-1">Detect & Test Microphone</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    Choose your microphone above, click <strong>Detect Mics</strong> if needed, and run the <strong>Test Voice & Mic</strong> tab before service to confirm clean signal pickup and live text.
                  </p>
                </div>

                <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4">
                  <p className="text-xs font-mono-tabular font-semibold text-amber-600 dark:text-amber-400 mb-1">
                    STEP 2
                  </p>
                  <h3 className="text-sm font-semibold mb-1">Watch Live Speech Feedback</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    Once live, Voice Control stays active continuously and displays every heard word in real time so you can inspect matches in the Debug Log.
                  </p>
                </div>

                <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4">
                  <p className="text-xs font-mono-tabular font-semibold text-amber-600 dark:text-amber-400 mb-1">
                    STEP 3
                  </p>
                  <h3 className="text-sm font-semibold mb-1">Lyrics-Only Hymn Cueing</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    Calling out an SDA hymn presents its lyrics immediately on stage <strong>without auto-starting any audio track</strong>, keeping singing timing in congregation hands.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {renderSampleGroup('Bible Verse Commands', BookOpen, BIBLE_SAMPLES, false)}
                <div className="flex flex-col gap-4">
                  {renderSampleGroup('SDA Hymn Commands (Lyrics Only)', Music, HYMN_SAMPLES, false)}
                  {renderSampleGroup('Stage & Playback Controls', SlidersHorizontal, STAGE_SAMPLES, false)}
                </div>
              </div>
            </>
          )}

          {tab === 'debug' && (
            <div className="flex flex-col gap-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (testInput.trim()) {
                    void onRunCommand(testInput);
                    setTestInput('');
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder='Run live command phrase (e.g. "Asante Twi John 3:16", "SDA Hymn 530", "Next passage")...'
                  className="flex-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 hover:bg-amber-500 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Run Live
                </button>
                <button
                  type="button"
                  onClick={onClearLogs}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-2 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Log
                </button>
              </form>

              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 p-3.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-semibold text-stone-700 dark:text-stone-300">
                    Real-Time Transcript Inspector
                  </span>
                  <span className="font-mono-tabular">
                    {lastAction ? `Last Action: ${lastAction.type}` : 'No commands parsed yet'}
                  </span>
                </div>
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100 min-h-[20px]">
                  {interimTranscript
                    ? `... ${interimTranscript}`
                    : lastHeardText
                      ? `"${lastHeardText}"`
                      : 'Speak into your microphone or run a test phrase above to inspect what is heard.'}
                </p>
                {lastAction && (
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    Parser Output: <strong>{lastAction.summary}</strong>
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-stone-200 dark:border-stone-800 divide-y divide-stone-200 dark:divide-stone-800 overflow-hidden">
                {voiceLogs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-stone-500 dark:text-stone-400">
                    No speech transcripts recorded yet. Click <strong>Start Mic & Voice Test</strong> or <strong>Go Live with Voice</strong> to inspect every heard phrase here.
                  </div>
                ) : (
                  voiceLogs.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs bg-white dark:bg-stone-900/40"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {entry.recognized ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-stone-900 dark:text-stone-100 break-words">
                            Heard: &ldquo;{entry.transcript}&rdquo;
                          </p>
                          <p className="text-stone-500 dark:text-stone-400 mt-0.5">
                            {entry.recognized ? 'Matched' : 'Unrecognized'} · {entry.actionType} ·{' '}
                            {entry.summary}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-stone-400 shrink-0">
                        {formatTime(entry.timestamp)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
