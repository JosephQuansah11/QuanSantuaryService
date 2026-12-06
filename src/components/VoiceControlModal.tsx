import React, {useEffect, useState} from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Mic,
  MicOff,
  Music,
  Play,
  SlidersHorizontal,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {VoiceListenerStatus} from '../hooks/useVocalControl';
import {VoiceCommandAction, VoiceDebugEntry} from '../types/domain';

interface VoiceControlModalProps {
  isOpen: boolean;
  initialTab?: 'tutorial' | 'debug';
  onClose: () => void;
  isListening: boolean;
  voiceStatus: VoiceListenerStatus;
  speechLocale: string;
  isSupported: boolean;
  interimTranscript: string;
  lastHeardText: string;
  lastAction: VoiceCommandAction | null;
  speechError: string | null;
  voiceLogs: VoiceDebugEntry[];
  onToggleListening: () => void;
  onRunCommand: (command: string) => Promise<void>;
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
  {phrase: 'Next verse', effect: 'Advances to next Bible verse or hymn stanza'},
  {phrase: 'Previous verse', effect: 'Steps back one verse or stanza'},
  {phrase: 'Blank screen', effect: 'Blanks the presentation stage'},
  {phrase: 'Show stage', effect: 'Restores stage output from blank screen'},
  {phrase: 'Play audio', effect: 'Starts hymn audio manually when choir is ready'},
  {phrase: 'Pause', effect: 'Pauses active hymn playback'},
];

export const VoiceControlModal: React.FC<VoiceControlModalProps> = ({
  isOpen,
  initialTab = 'tutorial',
  onClose,
  isListening,
  voiceStatus,
  speechLocale,
  isSupported,
  interimTranscript,
  lastHeardText,
  lastAction,
  speechError,
  voiceLogs,
  onToggleListening,
  onRunCommand,
  onClearLogs,
}) => {
  const [tab, setTab] = useState<'tutorial' | 'debug'>(initialTab);
  const [testInput, setTestInput] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'});
  };

  const renderSampleGroup = (
    title: string,
    Icon: React.ComponentType<{className?: string}>,
    items: SampleCommand[]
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
              onClick={() => void onRunCommand(item.phrase)}
              className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-800 dark:text-stone-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Play className="w-3 h-3" />
              Try
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-guide-title"
    >
      <div className="w-full max-w-4xl max-h-[88vh] rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#11161f] text-stone-900 dark:text-stone-100 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h2 id="voice-guide-title" className="text-base font-semibold">
                Vocal Control Tutorial & Live Debugger
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Speak Bible verses, SDA hymn numbers, or stage navigation cues with real-time speech inspection.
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
                  Stop Listening
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  Start Voice Control
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-200 dark:border-stone-700 p-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              aria-label="Close voice tutorial and debugger"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Speech Status Strip (always visible inside modal) */}
        <div className="px-5 py-3 bg-stone-50 dark:bg-stone-950/70 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
            <span className="font-semibold text-stone-700 dark:text-stone-300 whitespace-nowrap">
              Mic State:{' '}
              <span
                className={
                  voiceStatus === 'listening'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : voiceStatus === 'restarting'
                      ? 'text-amber-600 dark:text-amber-400'
                      : voiceStatus === 'error'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-stone-500'
                }
              >
                {voiceStatus === 'listening'
                  ? 'Listening Continuously'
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
            <span className="text-stone-600 dark:text-stone-400 font-mono-tabular">
              Locale: {speechLocale}
            </span>
            <span className="text-stone-400" aria-hidden="true">
              ·
            </span>
            <span className="text-stone-700 dark:text-stone-200 truncate">
              {interimTranscript
                ? `Hearing live: "${interimTranscript}"`
                : lastHeardText
                  ? `Last heard: "${lastHeardText}"`
                  : 'Waiting for speech input...'}
            </span>
          </div>

          {/* Sub-tab Switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-stone-200/70 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shrink-0">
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
          {!isSupported && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              Web Speech API is not supported in this browser window. Use Chrome or Edge for live microphone capture, or type commands in the command bar / test buttons below.
            </div>
          )}

          {speechError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{speechError}</span>
            </div>
          )}

          {tab === 'tutorial' ? (
            <>
              {/* 3-Step Workflow Overview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4">
                  <p className="text-xs font-mono-tabular font-semibold text-amber-600 dark:text-amber-400 mb-1">
                    STEP 1
                  </p>
                  <h3 className="text-sm font-semibold mb-1">Activate Continuous Voice</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    Click <strong>Voice Control</strong> in the top bar and allow microphone access. Voice Control stays active and automatically reconnects until you click <strong>Stop Voice</strong>.
                  </p>
                </div>

                <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4">
                  <p className="text-xs font-mono-tabular font-semibold text-amber-600 dark:text-amber-400 mb-1">
                    STEP 2
                  </p>
                  <h3 className="text-sm font-semibold mb-1">Watch Live Speech Feedback</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    Every word captured by the mic appears in real time inside the live speech strip and Debug Log so you can see exactly what was heard and troubleshoot pronunciation or noise.
                  </p>
                </div>

                <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-4">
                  <p className="text-xs font-mono-tabular font-semibold text-amber-600 dark:text-amber-400 mb-1">
                    STEP 3
                  </p>
                  <h3 className="text-sm font-semibold mb-1">Lyrics-Only Hymn Cueing</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    Calling out an SDA hymn presents its lyrics immediately on stage <strong>without auto-starting any audio track</strong>, letting the congregation or chorister begin when ready.
                  </p>
                </div>
              </div>

              {/* Interactive Try-It Command Sections */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {renderSampleGroup('Bible Verse Commands', BookOpen, BIBLE_SAMPLES)}
                <div className="flex flex-col gap-4">
                  {renderSampleGroup('SDA Hymn Commands (Lyrics Only)', Music, HYMN_SAMPLES)}
                  {renderSampleGroup('Stage & Playback Controls', SlidersHorizontal, STAGE_SAMPLES)}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Interactive Command Simulator inside Debugger */}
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
                  placeholder='Simulate a spoken phrase (e.g. "Asante Twi John 3:16", "SDA Hymn 530", "Next verse")...'
                  className="flex-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 hover:bg-amber-500 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Test Parse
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

              {/* Current Live Transcript Box */}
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

              {/* Chronological Heard Speech Log */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 divide-y divide-stone-200 dark:divide-stone-800 overflow-hidden">
                {voiceLogs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-stone-500 dark:text-stone-400">
                    No speech transcripts recorded yet. Click <strong>Start Voice Control</strong> and speak naturally to inspect every heard phrase here.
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
